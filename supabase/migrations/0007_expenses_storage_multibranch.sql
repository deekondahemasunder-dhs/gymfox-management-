-- GYMFOX Phase 7 Migration: Expenses & Private/Public Storage Policies

CREATE TABLE IF NOT EXISTS public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  category text NOT NULL CHECK (
    category IN ('Rent', 'Utilities', 'Salaries', 'Maintenance', 'Marketing', 'Inventory Restock', 'Other')
  ),
  title text NOT NULL,
  amount numeric(12, 2) NOT NULL CHECK (amount > 0),
  expense_date date NOT NULL DEFAULT CURRENT_DATE,
  receipt_path text,
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_expenses_gym_date ON public.expenses(gym_id, expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_branch ON public.expenses(gym_id, branch_id);

CREATE TRIGGER trg_expenses_updated_at
  BEFORE UPDATE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses FORCE ROW LEVEL SECURITY;

CREATE POLICY "Owners and managers can view expenses in accessible branches"
  ON public.expenses FOR SELECT
  USING (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager'])
    AND public.can_access_branch(gym_id, branch_id)
  );

CREATE POLICY "Owners and managers can manage expenses in accessible branches"
  ON public.expenses FOR ALL
  USING (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager'])
    AND public.can_access_branch(gym_id, branch_id)
  )
  WITH CHECK (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager'])
    AND public.can_access_branch(gym_id, branch_id)
  );

-- Storage Buckets (Private for receipts/invoices/photos, Public for opt-in marketplace)
INSERT INTO storage.buckets (id, name, public)
VALUES ('gym-private', 'gym-private', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('marketplace-public', 'marketplace-public', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Gym staff can access their private gym bucket"
  ON storage.objects FOR ALL
  USING (
    bucket_id = 'gym-private'
    AND split_part(name, '/', 1) ~ '^[0-9a-fA-F-]{36}$'
    AND split_part(name, '/', 1)::uuid IN (SELECT public.auth_gym_ids())
  )
  WITH CHECK (
    bucket_id = 'gym-private'
    AND split_part(name, '/', 1) ~ '^[0-9a-fA-F-]{36}$'
    AND split_part(name, '/', 1)::uuid IN (SELECT public.auth_gym_ids())
  );
