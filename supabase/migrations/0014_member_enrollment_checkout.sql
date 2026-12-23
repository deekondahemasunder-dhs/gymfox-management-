ALTER TABLE public.members
  ADD COLUMN blood_group text CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  ADD COLUMN address text CHECK (char_length(address) BETWEEN 1 AND 240);

ALTER TABLE public.invoices ADD COLUMN enrollment_request_id uuid;
CREATE UNIQUE INDEX invoices_enrollment_request_unique
  ON public.invoices (gym_id, enrollment_request_id) WHERE enrollment_request_id IS NOT NULL;

CREATE FUNCTION public.enroll_gym_member_with_invoice(
  p_gym_id uuid, p_branch_id uuid, p_plan_id uuid, p_name text, p_phone text,
  p_email text, p_gender text, p_start_date date, p_blood_group text, p_address text,
  p_request_id uuid, p_plan_minor bigint, p_setup_minor bigint, p_duration_days integer, p_currency text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_plan public.membership_plans%ROWTYPE;
  v_invoice public.invoices%ROWTYPE;
  v_enrollment jsonb;
  v_member_id uuid;
  v_subscription_id uuid;
  v_currency char(3);
  v_today date;
  v_total numeric(12,2);
BEGIN
  IF auth.uid() IS NULL
    OR NOT public.has_gym_role(p_gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    OR NOT public.can_access_branch(p_gym_id, p_branch_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Insufficient permissions for this branch.';
  END IF;
  IF p_request_id IS NULL OR p_start_date IS NULL OR NOT isfinite(p_start_date) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid enrollment details.';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_gym_id::text || ':' || p_request_id::text, 0));
  SELECT * INTO v_invoice FROM public.invoices
    WHERE gym_id = p_gym_id AND enrollment_request_id = p_request_id;
  IF FOUND THEN
    SELECT jsonb_build_object('id', m.id, 'memberCode', m.member_code,
      'planName', v_invoice.line_items->0->>'label', 'endDate', s.end_date)
    INTO v_enrollment
    FROM public.members m JOIN public.member_subscriptions s ON s.member_id = m.id AND s.gym_id = m.gym_id
    WHERE m.id = v_invoice.member_id AND m.gym_id = p_gym_id AND m.branch_id = p_branch_id
      AND s.id = v_invoice.subscription_id AND s.plan_id = p_plan_id AND s.start_date = p_start_date
      AND m.full_name = trim(p_name) AND m.phone = trim(p_phone)
      AND m.email IS NOT DISTINCT FROM nullif(trim(p_email), '')
      AND m.gender IS NOT DISTINCT FROM p_gender AND m.blood_group IS NOT DISTINCT FROM p_blood_group
      AND m.address IS NOT DISTINCT FROM nullif(trim(p_address), '');
    IF v_enrollment IS NULL OR v_invoice.branch_id IS DISTINCT FROM p_branch_id
      OR (v_invoice.line_items->0->>'unitMinor')::bigint IS DISTINCT FROM p_plan_minor
      OR coalesce((v_invoice.line_items->1->>'unitMinor')::bigint, 0) IS DISTINCT FROM p_setup_minor
      OR (v_invoice.line_items->0->>'durationDays')::integer IS DISTINCT FROM p_duration_days
      OR v_invoice.currency::text IS DISTINCT FROM p_currency THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'This enrollment request was already used.';
    END IF;
    RETURN v_enrollment || jsonb_build_object('invoiceId', v_invoice.id, 'total', v_invoice.total_amount);
  END IF;

  SELECT currency, (pg_catalog.clock_timestamp() AT TIME ZONE timezone)::date
  INTO v_currency, v_today FROM public.gyms WHERE id = p_gym_id FOR SHARE;
  SELECT * INTO v_plan FROM public.membership_plans
    WHERE id = p_plan_id AND gym_id = p_gym_id AND is_active
      AND (branch_id IS NULL OR branch_id = p_branch_id) FOR SHARE;
  IF NOT FOUND OR (v_plan.price * 100)::bigint IS DISTINCT FROM p_plan_minor
    OR (v_plan.setup_fee * 100)::bigint IS DISTINCT FROM p_setup_minor
    OR v_plan.duration_days IS DISTINCT FROM p_duration_days
    OR v_currency::text IS DISTINCT FROM p_currency THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'The plan changed. Refresh the plan and review the fee again.';
  END IF;

  v_total := v_plan.price + v_plan.setup_fee;
  v_enrollment := public.enroll_gym_member(p_gym_id, p_branch_id, p_plan_id, p_name, p_phone, p_email, p_gender, p_start_date);
  v_member_id := (v_enrollment->>'id')::uuid;
  UPDATE public.members SET blood_group = p_blood_group, address = nullif(trim(p_address), '')
    WHERE id = v_member_id AND gym_id = p_gym_id AND branch_id = p_branch_id;
  SELECT id INTO STRICT v_subscription_id FROM public.member_subscriptions
    WHERE gym_id = p_gym_id AND branch_id = p_branch_id AND member_id = v_member_id;

  INSERT INTO public.invoices (gym_id, branch_id, member_id, subscription_id, invoice_number, currency,
    subtotal, total_amount, status, due_date, line_items, enrollment_request_id)
  VALUES (p_gym_id, p_branch_id, v_member_id, v_subscription_id,
    'INV-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 12)), v_currency,
    v_total, v_total, CASE WHEN v_total = 0 THEN 'paid' ELSE 'unpaid' END, v_today,
    jsonb_build_array(jsonb_build_object('label', v_plan.name, 'memberName', trim(p_name),
      'amount', v_plan.price, 'unitMinor', p_plan_minor, 'durationDays', p_duration_days))
      || CASE WHEN v_plan.setup_fee > 0 THEN jsonb_build_array(jsonb_build_object(
        'label', 'One-time setup fee', 'amount', v_plan.setup_fee, 'unitMinor', p_setup_minor)) ELSE '[]'::jsonb END,
    p_request_id)
  RETURNING * INTO v_invoice;

  INSERT INTO public.audit_logs (gym_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (p_gym_id, auth.uid(), 'invoice.created', 'invoice', v_invoice.id::text,
    jsonb_build_object('invoiceNumber', v_invoice.invoice_number, 'totalAmount', v_total));
  RETURN v_enrollment || jsonb_build_object('invoiceId', v_invoice.id, 'total', v_total);
END;
$$;

REVOKE ALL ON FUNCTION public.enroll_gym_member_with_invoice(uuid, uuid, uuid, text, text, text, text,
  date, text, text, uuid, bigint, bigint, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enroll_gym_member_with_invoice(uuid, uuid, uuid, text, text, text, text,
  date, text, text, uuid, bigint, bigint, integer, text) TO authenticated;
