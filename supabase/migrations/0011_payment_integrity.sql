-- Freeze invoice currency at issuance and route settlement through the ledger.
ALTER TABLE public.invoices ADD COLUMN currency char(3);
UPDATE public.invoices i SET currency = g.currency FROM public.gyms g WHERE i.gym_id = g.id;
ALTER TABLE public.invoices ALTER COLUMN currency SET NOT NULL;

ALTER TABLE public.payments ADD COLUMN manual_request_id uuid UNIQUE;

REVOKE UPDATE, DELETE ON public.invoices FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.payments FROM PUBLIC, anon, authenticated;
DROP POLICY "Staff can update invoices" ON public.invoices;
DROP POLICY "Staff can record manual payments only" ON public.payments;

CREATE POLICY "New invoices have an unpaid balance in gym currency"
  ON public.invoices AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    status = 'unpaid' AND amount_paid = 0
    AND subtotal BETWEEN 0.01 AND 1000000 AND tax_amount BETWEEN 0 AND 1000000
    AND discount_amount BETWEEN 0 AND subtotal
    AND total_amount = subtotal - discount_amount + tax_amount
    AND EXISTS (
      SELECT 1 FROM public.gyms g WHERE g.id = invoices.gym_id AND g.currency = invoices.currency
    )
  );

CREATE TABLE public.stripe_checkout_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency text NOT NULL CHECK (currency IN ('inr', 'usd', 'eur', 'gbp')),
  livemode boolean NOT NULL,
  expires_at timestamptz NOT NULL,
  session_id text UNIQUE,
  state text NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'expired', 'paid', 'review')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX stripe_checkout_invoice ON public.stripe_checkout_attempts(invoice_id, created_at DESC);
ALTER TABLE public.stripe_checkout_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stripe_checkout_attempts FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.stripe_checkout_attempts FROM PUBLIC, anon, authenticated;

CREATE TABLE public.stripe_payment_events (
  event_id text PRIMARY KEY,
  attempt_id uuid NOT NULL REFERENCES public.stripe_checkout_attempts(id) ON DELETE RESTRICT,
  event_type text NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('paid', 'expired', 'ignored', 'review')),
  provider_payment_id text,
  amount_minor bigint,
  currency text,
  reason text,
  received_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.stripe_payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stripe_payment_events FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.stripe_payment_events FROM PUBLIC, anon, authenticated;

-- Internal only. Both settlement paths lock the invoice before calling this helper.
CREATE FUNCTION public.post_invoice_payment(
  p_invoice public.invoices, p_amount numeric, p_method text,
  p_actor uuid, p_request_id uuid, p_provider_payment_id text
)
RETURNS jsonb
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
  v_ledger_total numeric;
  v_paid numeric;
  v_status text;
  v_payment_id uuid;
BEGIN
  IF p_invoice.status NOT IN ('unpaid', 'partial')
     OR p_amount IS NULL OR p_amount <= 0 OR round(p_amount, 2) <> p_amount
     OR p_amount > p_invoice.total_amount - p_invoice.amount_paid THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Payment exceeds the open invoice balance or the invoice is closed.';
  END IF;

  SELECT coalesce(sum(amount), 0) INTO v_ledger_total FROM public.payments
  WHERE invoice_id = p_invoice.id AND status = 'verified';

  IF v_ledger_total <> p_invoice.amount_paid OR EXISTS (
    SELECT 1 FROM public.payments p WHERE p.invoice_id = p_invoice.id AND p.status = 'verified'
      AND (p.gym_id <> p_invoice.gym_id OR p.branch_id <> p_invoice.branch_id)
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Invoice requires ledger reconciliation.';
  END IF;

  INSERT INTO public.payments (
    gym_id, branch_id, invoice_id, amount, method, provider, provider_payment_id,
    status, verified_via, recorded_by, manual_request_id
  ) VALUES (
    p_invoice.gym_id, p_invoice.branch_id, p_invoice.id, p_amount, p_method,
    CASE WHEN p_provider_payment_id IS NOT NULL THEN 'stripe' END,
    p_provider_payment_id, 'verified',
    CASE WHEN p_provider_payment_id IS NULL THEN 'manual_staff' ELSE 'webhook' END,
    p_actor, p_request_id
  ) RETURNING id INTO v_payment_id;

  v_paid := v_ledger_total + p_amount;
  v_status := CASE WHEN v_paid = p_invoice.total_amount THEN 'paid' ELSE 'partial' END;

  UPDATE public.invoices SET amount_paid = v_paid, status = v_status WHERE id = p_invoice.id;

  INSERT INTO public.audit_logs (gym_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    p_invoice.gym_id, p_actor,
    CASE WHEN p_provider_payment_id IS NULL THEN 'payment.manual_recorded' ELSE 'payment.stripe_verified' END,
    'invoice', p_invoice.id::text,
    jsonb_build_object('paymentId', v_payment_id, 'amount', p_amount, 'currency', p_invoice.currency)
  );
  RETURN jsonb_build_object('amountPaid', v_paid, 'status', v_status);
END;
$$;

CREATE FUNCTION public.record_manual_invoice_payment(
  p_gym_id uuid, p_invoice_id uuid, p_amount numeric, p_method text, p_request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_invoice public.invoices%ROWTYPE;
  v_payment public.payments%ROWTYPE;
  v_actor uuid := auth.uid();
BEGIN
  IF v_actor IS NULL OR NOT public.has_gym_role(p_gym_id, ARRAY['gym_owner', 'branch_manager', 'staff']) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Insufficient billing permissions.';
  END IF;
  IF p_method IS NULL OR p_method NOT IN ('cash', 'upi', 'card', 'bank_transfer') OR p_request_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid manual payment request.';
  END IF;

  SELECT * INTO v_invoice FROM public.invoices
  WHERE id = p_invoice_id AND gym_id = p_gym_id FOR UPDATE;
  IF NOT FOUND OR NOT public.can_access_branch(p_gym_id, v_invoice.branch_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Invoice unavailable.';
  END IF;

  SELECT * INTO v_payment FROM public.payments WHERE manual_request_id = p_request_id;
  IF FOUND THEN
    IF v_payment.invoice_id <> v_invoice.id OR v_payment.recorded_by IS DISTINCT FROM v_actor
       OR v_payment.amount IS DISTINCT FROM p_amount OR v_payment.method <> p_method THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Payment request ID has already been used.';
    END IF;
    RETURN jsonb_build_object('amountPaid', v_invoice.amount_paid, 'status', v_invoice.status);
  END IF;

  IF EXISTS (SELECT 1 FROM public.stripe_checkout_attempts
    WHERE invoice_id = v_invoice.id AND state = 'review') THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'The online payment needs reconciliation.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.stripe_checkout_attempts
    WHERE invoice_id = v_invoice.id AND state = 'open' AND expires_at > clock_timestamp()) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'A Stripe checkout is still open for this invoice.';
  END IF;

  RETURN public.post_invoice_payment(v_invoice, p_amount, p_method, v_actor, p_request_id, NULL);
END;
$$;

-- The session key is server-generated and reused under the invoice lock.
CREATE FUNCTION public.reserve_stripe_checkout(p_gym_id uuid, p_invoice_id uuid, p_livemode boolean)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_invoice public.invoices%ROWTYPE;
  v_attempt public.stripe_checkout_attempts%ROWTYPE;
  v_amount bigint;
  v_currency text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_gym_role(p_gym_id, ARRAY['gym_owner', 'branch_manager', 'staff']) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Insufficient billing permissions.';
  END IF;
  SELECT * INTO v_invoice FROM public.invoices
  WHERE id = p_invoice_id AND gym_id = p_gym_id FOR UPDATE;
  IF NOT FOUND OR NOT public.can_access_branch(p_gym_id, v_invoice.branch_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Invoice unavailable.';
  END IF;

  v_currency := lower(v_invoice.currency::text);
  v_amount := (v_invoice.total_amount - v_invoice.amount_paid) * 100;
  IF v_currency NOT IN ('inr', 'usd', 'eur', 'gbp') OR v_amount <= 0
     OR v_invoice.status NOT IN ('unpaid', 'partial') THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Invoice is not eligible for Stripe checkout.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.stripe_checkout_attempts WHERE invoice_id = v_invoice.id AND state = 'review')
     OR v_invoice.amount_paid <> (SELECT coalesce(sum(p.amount), 0) FROM public.payments p
       WHERE p.invoice_id = v_invoice.id AND p.status = 'verified')
     OR EXISTS (SELECT 1 FROM public.payments p WHERE p.invoice_id = v_invoice.id AND p.status = 'verified'
       AND (p.gym_id <> v_invoice.gym_id OR p.branch_id <> v_invoice.branch_id)) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Invoice requires ledger reconciliation.';
  END IF;

  SELECT * INTO v_attempt FROM public.stripe_checkout_attempts
  WHERE invoice_id = v_invoice.id AND state = 'open' AND expires_at > clock_timestamp()
  ORDER BY created_at DESC LIMIT 1;
  IF NOT FOUND THEN
    INSERT INTO public.stripe_checkout_attempts (invoice_id, amount_minor, currency, livemode, expires_at)
    VALUES (v_invoice.id, v_amount, v_currency, p_livemode, date_trunc('second', clock_timestamp()) + interval '45 minutes')
    RETURNING * INTO v_attempt;
  ELSIF v_attempt.livemode <> p_livemode THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'A checkout is open in a different Stripe mode.';
  END IF;

  RETURN jsonb_build_object(
    'id', v_attempt.id, 'sessionId', v_attempt.session_id, 'amountMinor', v_attempt.amount_minor,
    'currency', v_attempt.currency, 'expiresAt', v_attempt.expires_at, 'invoiceNumber', v_invoice.invoice_number
  );
END;
$$;

CREATE FUNCTION public.link_stripe_checkout(p_attempt_id uuid, p_session_id text)
RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $$
  WITH linked AS (
    UPDATE public.stripe_checkout_attempts
    SET session_id = p_session_id
    WHERE id = p_attempt_id AND p_session_id IS NOT NULL
      AND (session_id IS NULL OR session_id = p_session_id)
    RETURNING id
  )
  SELECT EXISTS (SELECT 1 FROM linked)
$$;

CREATE FUNCTION public.apply_stripe_checkout_event(
  p_event_id text, p_event_type text, p_attempt_id uuid, p_session_id text,
  p_livemode boolean, p_payment_id text, p_amount_minor bigint, p_currency text
)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_invoice public.invoices%ROWTYPE;
  v_attempt public.stripe_checkout_attempts%ROWTYPE;
  v_outcome text;
  v_reason text;
BEGIN
  -- Use the same lock order as manual settlement and reservation.
  SELECT i.* INTO v_invoice FROM public.invoices i
  JOIN public.stripe_checkout_attempts a ON a.invoice_id = i.id
  WHERE a.id = p_attempt_id FOR UPDATE OF i;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Stripe checkout reference is unknown.';
  END IF;

  SELECT * INTO v_attempt FROM public.stripe_checkout_attempts WHERE id = p_attempt_id FOR UPDATE;
  IF v_attempt.session_id IS DISTINCT FROM p_session_id OR v_attempt.livemode IS DISTINCT FROM p_livemode THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Stripe checkout binding does not match.';
  END IF;

  SELECT outcome INTO v_outcome FROM public.stripe_payment_events
  WHERE event_id = p_event_id AND attempt_id = p_attempt_id;
  IF FOUND THEN RETURN v_outcome; END IF;

  IF p_event_type = 'checkout.session.expired' THEN
    v_outcome := 'ignored';
    IF v_attempt.state = 'open' THEN
      UPDATE public.stripe_checkout_attempts SET state = 'expired' WHERE id = p_attempt_id;
      v_outcome := 'expired';
    END IF;
  ELSIF p_event_type = 'checkout.session.completed' THEN
    IF v_attempt.state = 'paid' AND EXISTS (
      SELECT 1 FROM public.stripe_payment_events e
      WHERE e.attempt_id = p_attempt_id AND e.outcome = 'paid'
        AND e.provider_payment_id = p_payment_id
        AND e.amount_minor = p_amount_minor AND e.currency = p_currency
    ) THEN
      v_outcome := 'ignored';
    ELSIF v_attempt.state IN ('paid', 'review')
       OR v_attempt.amount_minor IS DISTINCT FROM p_amount_minor
       OR v_attempt.currency IS DISTINCT FROM p_currency
       OR lower(v_invoice.currency::text) IS DISTINCT FROM p_currency
       OR p_payment_id IS NULL THEN
      v_reason := 'Provider payment differs from the expected checkout.';
    ELSE
      BEGIN
        PERFORM public.post_invoice_payment(v_invoice, p_amount_minor::numeric / 100, 'online_gateway', NULL, NULL, p_payment_id);
        UPDATE public.stripe_checkout_attempts SET state = 'paid' WHERE id = p_attempt_id;
        v_outcome := 'paid';
      EXCEPTION WHEN check_violation OR unique_violation THEN
        v_reason := 'Captured funds require invoice or ledger reconciliation.';
      END;
    END IF;
  ELSE
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Unexpected Stripe event type.';
  END IF;

  IF v_reason IS NOT NULL THEN
    IF v_attempt.state <> 'paid' THEN
      UPDATE public.stripe_checkout_attempts SET state = 'review' WHERE id = p_attempt_id;
    END IF;
    INSERT INTO public.audit_logs (gym_id, action, entity_type, entity_id, metadata)
    VALUES (v_invoice.gym_id, 'payment.stripe_review', 'invoice', v_invoice.id::text,
      jsonb_build_object('eventId', p_event_id, 'reason', v_reason));
    v_outcome := 'review';
  END IF;

  INSERT INTO public.stripe_payment_events (event_id, attempt_id, event_type, outcome, provider_payment_id, amount_minor, currency, reason)
  VALUES (p_event_id, p_attempt_id, p_event_type, v_outcome, p_payment_id, p_amount_minor, p_currency, v_reason);
  RETURN v_outcome;
END;
$$;

REVOKE ALL ON FUNCTION public.post_invoice_payment(public.invoices, numeric, text, uuid, uuid, text) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.record_manual_invoice_payment(uuid, uuid, numeric, text, uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.reserve_stripe_checkout(uuid, uuid, boolean) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.link_stripe_checkout(uuid, text) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.apply_stripe_checkout_event(text, text, uuid, text, boolean, text, bigint, text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.record_manual_invoice_payment(uuid, uuid, numeric, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_stripe_checkout(uuid, uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.link_stripe_checkout(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.apply_stripe_checkout_event(text, text, uuid, text, boolean, text, bigint, text) TO service_role;
