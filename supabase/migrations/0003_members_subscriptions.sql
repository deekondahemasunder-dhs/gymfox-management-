-- GYMFOX Phase 3 Migration: Members & Member Subscriptions

CREATE TABLE IF NOT EXISTS public.members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  member_code text NOT NULL,
  full_name text NOT NULL,
  phone text NOT NULL,
  email text,
  gender text CHECK (gender IN ('male', 'female', 'other')),
  dob date,
  photo_path text,
  emergency_contact jsonb NOT NULL DEFAULT '{}'::jsonb,
  health_notes text,
  qr_secret text NOT NULL DEFAULT encode(gen_random_bytes(16), 'hex'),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expiring', 'expired', 'frozen', 'inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (gym_id, member_code)
);

CREATE INDEX IF NOT EXISTS idx_members_gym_status ON public.members(gym_id, status);
CREATE INDEX IF NOT EXISTS idx_members_gym_branch_created ON public.members(gym_id, branch_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_members_gym_phone ON public.members(gym_id, phone);

CREATE TRIGGER trg_members_updated_at
  BEFORE UPDATE ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.member_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES public.membership_plans(id) ON DELETE RESTRICT,
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  end_date date NOT NULL,
  frozen_at timestamptz,
  freeze_days_used integer NOT NULL DEFAULT 0 CHECK (freeze_days_used >= 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'frozen', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_member_subs_gym_end ON public.member_subscriptions(gym_id, end_date);
CREATE INDEX IF NOT EXISTS idx_member_subs_member ON public.member_subscriptions(member_id, status);

CREATE TRIGGER trg_member_subscriptions_updated_at
  BEFORE UPDATE ON public.member_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.members FORCE ROW LEVEL SECURITY;

ALTER TABLE public.member_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_subscriptions FORCE ROW LEVEL SECURITY;

-- Members RLS
CREATE POLICY "Staff and self can view members"
  ON public.members FOR SELECT
  USING (
    user_id = auth.uid()
    OR (
      public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff', 'trainer'])
      AND public.can_access_branch(gym_id, branch_id)
    )
    OR public.is_meru_super_admin()
  );

CREATE POLICY "Staff can manage members in accessible branches"
  ON public.members FOR ALL
  USING (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  )
  WITH CHECK (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  );

-- Member Subscriptions RLS
CREATE POLICY "Staff and self can view subscriptions"
  ON public.member_subscriptions FOR SELECT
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

CREATE POLICY "Staff can manage subscriptions in accessible branches"
  ON public.member_subscriptions FOR ALL
  USING (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  )
  WITH CHECK (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  );
