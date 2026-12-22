-- GYMFOX Phase 4 Migration: Invoices, Payments & Attendance Logs

CREATE TABLE IF NOT EXISTS public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  subscription_id uuid REFERENCES public.member_subscriptions(id) ON DELETE SET NULL,
  invoice_number text NOT NULL,
  subtotal numeric(12, 2) NOT NULL CHECK (subtotal >= 0),
  tax_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  discount_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  total_amount numeric(12, 2) NOT NULL CHECK (total_amount >= 0),
  amount_paid numeric(12, 2) NOT NULL DEFAULT 0 CHECK (amount_paid >= 0),
  due_date date NOT NULL DEFAULT CURRENT_DATE,
  status text NOT NULL DEFAULT 'unpaid' CHECK (status IN ('draft', 'unpaid', 'partial', 'paid', 'void')),
  line_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (gym_id, invoice_number)
);

CREATE INDEX IF NOT EXISTS idx_invoices_gym_status ON public.invoices(gym_id, status);
CREATE INDEX IF NOT EXISTS idx_invoices_member ON public.invoices(member_id, created_at DESC);

CREATE TRIGGER trg_invoices_updated_at
  BEFORE UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  amount numeric(12, 2) NOT NULL CHECK (amount > 0),
  method text NOT NULL CHECK (method IN ('cash', 'upi', 'card', 'bank_transfer', 'online_gateway')),
  provider text CHECK (provider IN ('razorpay', 'stripe')),
  provider_payment_id text UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'failed', 'refunded')),
  verified_via text NOT NULL CHECK (verified_via IN ('manual_staff', 'webhook')),
  paid_at timestamptz NOT NULL DEFAULT now(),
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payments_gym_paid ON public.payments(gym_id, paid_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_invoice ON public.payments(invoice_id);

CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.attendance_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  check_in_at timestamptz NOT NULL DEFAULT now(),
  check_out_at timestamptz,
  method text NOT NULL DEFAULT 'qr' CHECK (method IN ('qr', 'rfid', 'manual')),
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_attendance_gym_checkin ON public.attendance_logs(gym_id, check_in_at DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_member_checkin ON public.attendance_logs(member_id, check_in_at DESC);

ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices FORCE ROW LEVEL SECURITY;

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments FORCE ROW LEVEL SECURITY;

ALTER TABLE public.attendance_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_logs FORCE ROW LEVEL SECURITY;

-- Invoices RLS
CREATE POLICY "Staff and self can view invoices"
  ON public.invoices FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.members m
      WHERE m.id = member_id AND m.user_id = auth.uid()
    )
    OR (
      public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
      AND public.can_access_branch(gym_id, branch_id)
    )
    OR public.is_meru_super_admin()
  );

CREATE POLICY "Staff can manage invoices in accessible branches"
  ON public.invoices FOR ALL
  USING (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  )
  WITH CHECK (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  );

-- Payments RLS
CREATE POLICY "Staff and self can view payments"
  ON public.payments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.invoices inv
      JOIN public.members m ON m.id = inv.member_id
      WHERE inv.id = invoice_id AND m.user_id = auth.uid()
    )
    OR (
      public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
      AND public.can_access_branch(gym_id, branch_id)
    )
    OR public.is_meru_super_admin()
  );

CREATE POLICY "Staff can record manual payments only"
  ON public.payments FOR INSERT
  WITH CHECK (
    verified_via = 'manual_staff'
    AND method IN ('cash', 'upi', 'card', 'bank_transfer')
    AND public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  );

-- Attendance Logs RLS
CREATE POLICY "Staff and self can view attendance"
  ON public.attendance_logs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.members m
      WHERE m.id = member_id AND m.user_id = auth.uid()
    )
    OR (
      public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff', 'trainer'])
      AND public.can_access_branch(gym_id, branch_id)
    )
    OR public.is_meru_super_admin()
  );

CREATE POLICY "Staff can record attendance in accessible branches"
  ON public.attendance_logs FOR INSERT
  WITH CHECK (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff', 'trainer'])
    AND public.can_access_branch(gym_id, branch_id)
  );
