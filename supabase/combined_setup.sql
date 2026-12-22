-- GYMFOX Combined Supabase Setup Script
-- Generated from supabase/migrations/0001..0008

-- ============================================================================
-- FILE: 0001_foundation_core.sql
-- ============================================================================
-- GYMFOX Phase 1 Core Migration
-- Multi-tenant foundation: profiles, gyms, branches, gym_users, audit_logs, and RLS helpers.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 1. Profiles (linked 1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text,
  avatar_url text,
  is_super_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Gyms (Tenant organizations)
CREATE TABLE IF NOT EXISTS public.gyms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  logo_path text,
  currency char(3) NOT NULL DEFAULT 'INR',
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  saas_plan text NOT NULL DEFAULT 'starter' CHECK (saas_plan IN ('starter', 'growth', 'enterprise')),
  status text NOT NULL DEFAULT 'trial' CHECK (status IN ('active', 'suspended', 'trial')),
  onboarding_completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_gyms_updated_at
  BEFORE UPDATE ON public.gyms
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Branches (Physical locations per gym)
CREATE TABLE IF NOT EXISTS public.branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  name text NOT NULL,
  code text,
  address text,
  city text,
  phone text,
  operating_hours jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_default boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_branches_gym_id ON public.branches(gym_id);

CREATE TRIGGER trg_branches_updated_at
  BEFORE UPDATE ON public.branches
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Gym Users (RBAC membership & branch scope)
CREATE TABLE IF NOT EXISTS public.gym_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('gym_owner', 'branch_manager', 'staff', 'trainer', 'member')),
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'invited', 'disabled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (gym_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_gym_users_user_id ON public.gym_users(user_id);
CREATE INDEX IF NOT EXISTS idx_gym_users_gym_role ON public.gym_users(gym_id, role);

CREATE TRIGGER trg_gym_users_updated_at
  BEFORE UPDATE ON public.gym_users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Audit Logs (Append-only security & financial trail)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid REFERENCES public.gyms(id) ON DELETE SET NULL,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_address text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_gym_created ON public.audit_logs(gym_id, created_at DESC);

-- RLS Helper Functions
CREATE OR REPLACE FUNCTION public.is_meru_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND is_super_admin = true
  );
$$;

CREATE OR REPLACE FUNCTION public.auth_gym_ids()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT gym_id FROM public.gym_users
  WHERE user_id = auth.uid() AND status = 'active';
$$;

CREATE OR REPLACE FUNCTION public.has_gym_role(target_gym_id uuid, allowed_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.gym_users
    WHERE gym_id = target_gym_id
      AND user_id = auth.uid()
      AND status = 'active'
      AND role = ANY(allowed_roles)
  );
$$;

CREATE OR REPLACE FUNCTION public.can_access_branch(target_gym_id uuid, target_branch_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.gym_users
    WHERE gym_id = target_gym_id
      AND user_id = auth.uid()
      AND status = 'active'
      AND (
        role = 'gym_owner'
        OR branch_id IS NULL
        OR branch_id = target_branch_id
      )
  );
$$;

-- Enable & Force Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;

ALTER TABLE public.gyms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gyms FORCE ROW LEVEL SECURITY;

ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branches FORCE ROW LEVEL SECURITY;

ALTER TABLE public.gym_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gym_users FORCE ROW LEVEL SECURITY;

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs FORCE ROW LEVEL SECURITY;

-- Profiles Policies
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (id = auth.uid() OR public.is_meru_super_admin());

CREATE POLICY "Users can update own non-privileged profile"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND is_super_admin = (SELECT p.is_super_admin FROM public.profiles p WHERE p.id = auth.uid())
  );

-- Gyms Policies
CREATE POLICY "Members can view their gyms"
  ON public.gyms FOR SELECT
  USING (id IN (SELECT public.auth_gym_ids()) OR public.is_meru_super_admin());

CREATE POLICY "Owners can update their gym"
  ON public.gyms FOR UPDATE
  USING (public.has_gym_role(id, ARRAY['gym_owner']))
  WITH CHECK (public.has_gym_role(id, ARRAY['gym_owner']));

-- Branches Policies
CREATE POLICY "Gym users can view accessible branches"
  ON public.branches FOR SELECT
  USING (public.can_access_branch(gym_id, id) OR public.is_meru_super_admin());

CREATE POLICY "Owners can manage branches"
  ON public.branches FOR ALL
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner']))
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner']));

-- Gym Users Policies
CREATE POLICY "Gym users can view members in their gym"
  ON public.gym_users FOR SELECT
  USING (
    user_id = auth.uid()
    OR public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager'])
    OR public.is_meru_super_admin()
  );

CREATE POLICY "Owners can manage gym users"
  ON public.gym_users FOR ALL
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner']))
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner']));

-- Audit Logs Policies (Read-only for owners & super admin; inserts via server/service role)
CREATE POLICY "Owners and super admin can read audit logs"
  ON public.audit_logs FOR SELECT
  USING (
    public.has_gym_role(gym_id, ARRAY['gym_owner'])
    OR public.is_meru_super_admin()
  );


-- ============================================================================
-- FILE: 0002_auth_onboarding.sql
-- ============================================================================
-- GYMFOX Phase 2 Migration: Auth Triggers, Membership Plans & Transactional Onboarding

-- 1. Auto-create profile when a new auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, phone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.email, ''),
    NEW.phone
  )
  ON CONFLICT (id) DO UPDATE
  SET
    email = COALESCE(NULLIF(EXCLUDED.email, ''), public.profiles.email),
    full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), public.profiles.full_name);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. Membership Plans table (needed for Onboarding Step 3 & Phase 3)
CREATE TABLE IF NOT EXISTS public.membership_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text,
  duration_days integer NOT NULL CHECK (duration_days > 0),
  price numeric(12, 2) NOT NULL CHECK (price >= 0),
  setup_fee numeric(12, 2) NOT NULL DEFAULT 0 CHECK (setup_fee >= 0),
  freeze_days_allowed integer NOT NULL DEFAULT 0 CHECK (freeze_days_allowed >= 0),
  features jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_membership_plans_gym_active
  ON public.membership_plans(gym_id, is_active);

CREATE TRIGGER trg_membership_plans_updated_at
  BEFORE UPDATE ON public.membership_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.membership_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membership_plans FORCE ROW LEVEL SECURITY;

CREATE POLICY "Gym users can view active plans"
  ON public.membership_plans FOR SELECT
  USING (
    gym_id IN (SELECT public.auth_gym_ids())
    OR public.is_meru_super_admin()
  );

CREATE POLICY "Owners and managers can manage plans"
  ON public.membership_plans FOR ALL
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager']))
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager']));

-- 3. Transactional Onboarding RPC
CREATE OR REPLACE FUNCTION public.complete_gym_onboarding(
  p_gym_name text,
  p_slug text,
  p_currency char(3),
  p_timezone text,
  p_branch_name text,
  p_branch_city text,
  p_branch_address text,
  p_branch_phone text,
  p_plans jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_gym_id uuid;
  v_branch_id uuid;
  v_plan jsonb;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO public.gyms (name, slug, currency, timezone, owner_id, onboarding_completed)
  VALUES (p_gym_name, p_slug, p_currency, p_timezone, v_user_id, true)
  RETURNING id INTO v_gym_id;

  INSERT INTO public.branches (gym_id, name, city, address, phone, is_default)
  VALUES (v_gym_id, p_branch_name, p_branch_city, p_branch_address, p_branch_phone, true)
  RETURNING id INTO v_branch_id;

  INSERT INTO public.gym_users (gym_id, user_id, role, branch_id, status)
  VALUES (v_gym_id, v_user_id, 'gym_owner', NULL, 'active');

  IF jsonb_typeof(p_plans) = 'array' THEN
    FOR v_plan IN SELECT * FROM jsonb_array_elements(p_plans)
    LOOP
      INSERT INTO public.membership_plans (gym_id, branch_id, name, duration_days, price)
      VALUES (
        v_gym_id,
        NULL,
        COALESCE(v_plan ->> 'name', 'Standard Plan'),
        GREATEST(1, COALESCE((v_plan ->> 'duration_days')::integer, 30)),
        GREATEST(0, COALESCE((v_plan ->> 'price')::numeric, 0))
      );
    END LOOP;
  END IF;

  INSERT INTO public.audit_logs (gym_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    v_gym_id,
    v_user_id,
    'gym.onboarded',
    'gym',
    v_gym_id::text,
    jsonb_build_object('branch_id', v_branch_id, 'currency', p_currency)
  );

  RETURN jsonb_build_object('gym_id', v_gym_id, 'branch_id', v_branch_id);
END;
$$;


-- ============================================================================
-- FILE: 0003_members_subscriptions.sql
-- ============================================================================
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


-- ============================================================================
-- FILE: 0004_billing_attendance.sql
-- ============================================================================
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


-- ============================================================================
-- FILE: 0005_trainers_fitness_member_pwa.sql
-- ============================================================================
-- GYMFOX Phase 5 Migration: Trainers, Workout & Diet Plans, and Member Progress

CREATE TABLE IF NOT EXISTS public.trainers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  phone text NOT NULL,
  email text,
  specializations text[] NOT NULL DEFAULT '{}'::text[],
  commission_rate numeric(5, 2) NOT NULL DEFAULT 20.00 CHECK (commission_rate >= 0 AND commission_rate <= 100),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_trainers_gym_status ON public.trainers(gym_id, status);

CREATE TRIGGER trg_trainers_updated_at
  BEFORE UPDATE ON public.trainers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.member_trainer_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  trainer_id uuid NOT NULL REFERENCES public.trainers(id) ON DELETE CASCADE,
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  end_date date,
  notes text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_mta_updated_at
  BEFORE UPDATE ON public.member_trainer_assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.trainer_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  trainer_id uuid NOT NULL REFERENCES public.trainers(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  scheduled_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled', 'no_show')),
  payout_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (payout_amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_trainer_sessions_updated_at
  BEFORE UPDATE ON public.trainer_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.workout_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  title text NOT NULL,
  goal text NOT NULL DEFAULT 'Strength',
  difficulty text NOT NULL DEFAULT 'Intermediate' CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
  is_template boolean NOT NULL DEFAULT true,
  schedule jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_workout_plans_updated_at
  BEFORE UPDATE ON public.workout_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.diet_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  title text NOT NULL,
  calories_target integer NOT NULL DEFAULT 2200 CHECK (calories_target > 0),
  macros jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_template boolean NOT NULL DEFAULT true,
  meals jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_diet_plans_updated_at
  BEFORE UPDATE ON public.diet_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.member_fitness_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  workout_plan_id uuid REFERENCES public.workout_plans(id) ON DELETE SET NULL,
  diet_plan_id uuid REFERENCES public.diet_plans(id) ON DELETE SET NULL,
  assigned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  end_date date,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_mfa_updated_at
  BEFORE UPDATE ON public.member_fitness_assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.member_progress_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  logged_at date NOT NULL DEFAULT CURRENT_DATE,
  weight_kg numeric(5, 2) CHECK (weight_kg > 0),
  body_fat_pct numeric(4, 1) CHECK (body_fat_pct >= 0 AND body_fat_pct <= 70),
  measurements jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_progress_member_date ON public.member_progress_logs(member_id, logged_at DESC);

-- Enable & Force RLS
ALTER TABLE public.trainers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trainers FORCE ROW LEVEL SECURITY;

ALTER TABLE public.member_trainer_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_trainer_assignments FORCE ROW LEVEL SECURITY;

ALTER TABLE public.trainer_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trainer_sessions FORCE ROW LEVEL SECURITY;

ALTER TABLE public.workout_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_plans FORCE ROW LEVEL SECURITY;

ALTER TABLE public.diet_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diet_plans FORCE ROW LEVEL SECURITY;

ALTER TABLE public.member_fitness_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_fitness_assignments FORCE ROW LEVEL SECURITY;

ALTER TABLE public.member_progress_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_progress_logs FORCE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Gym users can view trainers"
  ON public.trainers FOR SELECT
  USING (gym_id IN (SELECT public.auth_gym_ids()) OR public.is_meru_super_admin());

CREATE POLICY "Owners and managers can manage trainers"
  ON public.trainers FOR ALL
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager']))
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager']));

CREATE POLICY "Gym users can view workout and diet plans"
  ON public.workout_plans FOR SELECT
  USING (gym_id IN (SELECT public.auth_gym_ids()) OR public.is_meru_super_admin());

CREATE POLICY "Staff and trainers can manage workout plans"
  ON public.workout_plans FOR ALL
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'trainer']))
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'trainer']));

CREATE POLICY "Gym users can view diet plans"
  ON public.diet_plans FOR SELECT
  USING (gym_id IN (SELECT public.auth_gym_ids()) OR public.is_meru_super_admin());

CREATE POLICY "Staff and trainers can manage diet plans"
  ON public.diet_plans FOR ALL
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'trainer']))
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'trainer']));

CREATE POLICY "Staff and self can view fitness assignments"
  ON public.member_fitness_assignments FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.members m WHERE m.id = member_id AND m.user_id = auth.uid())
    OR public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'trainer'])
  );

CREATE POLICY "Staff and self can manage progress logs"
  ON public.member_progress_logs FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.members m WHERE m.id = member_id AND m.user_id = auth.uid())
    OR public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'trainer'])
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.members m WHERE m.id = member_id AND m.user_id = auth.uid())
    OR public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'trainer'])
  );


-- ============================================================================
-- FILE: 0006_crm_whatsapp_inventory.sql
-- ============================================================================
-- GYMFOX Phase 6 Migration: Enquiry CRM, WhatsApp Automation & Inventory

CREATE TABLE IF NOT EXISTS public.enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  full_name text NOT NULL,
  phone text NOT NULL,
  email text,
  source text NOT NULL DEFAULT 'walk_in' CHECK (source IN ('walk_in', 'phone', 'instagram', 'referral', 'marketplace')),
  stage text NOT NULL DEFAULT 'new' CHECK (stage IN ('new', 'contacted', 'trial_scheduled', 'negotiation', 'converted', 'lost')),
  assigned_to uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  next_follow_up_at timestamptz,
  notes text,
  converted_member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_enquiries_gym_stage ON public.enquiries(gym_id, stage);

CREATE TRIGGER trg_enquiries_updated_at
  BEFORE UPDATE ON public.enquiries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.whatsapp_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  template_key text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  category text NOT NULL DEFAULT 'transactional' CHECK (category IN ('transactional', 'reminder', 'marketing')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (gym_id, template_key)
);

CREATE TRIGGER trg_whatsapp_templates_updated_at
  BEFORE UPDATE ON public.whatsapp_templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.whatsapp_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  recipient_phone text NOT NULL,
  template_key text NOT NULL,
  opt_in_verified boolean NOT NULL DEFAULT false,
  provider_message_id text,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'delivered', 'failed')),
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_logs_gym_created ON public.whatsapp_logs(gym_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  sku text NOT NULL,
  name text NOT NULL,
  category text NOT NULL DEFAULT 'Supplements',
  cost_price numeric(12, 2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  selling_price numeric(12, 2) NOT NULL CHECK (selling_price >= 0),
  stock_qty integer NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  low_stock_threshold integer NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (gym_id, branch_id, sku)
);

CREATE INDEX IF NOT EXISTS idx_products_gym_branch ON public.products(gym_id, branch_id);

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  movement_type text NOT NULL CHECK (movement_type IN ('sale', 'restock', 'adjustment')),
  delta integer NOT NULL,
  reference_invoice_id uuid REFERENCES public.invoices(id) ON DELETE SET NULL,
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable & Force RLS
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiries FORCE ROW LEVEL SECURITY;

ALTER TABLE public.whatsapp_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_templates FORCE ROW LEVEL SECURITY;

ALTER TABLE public.whatsapp_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_logs FORCE ROW LEVEL SECURITY;

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products FORCE ROW LEVEL SECURITY;

ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements FORCE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Staff can manage enquiries in accessible branches"
  ON public.enquiries FOR ALL
  USING (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  )
  WITH CHECK (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  );

CREATE POLICY "Staff can manage whatsapp templates and logs"
  ON public.whatsapp_templates FOR ALL
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff']))
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff']));

CREATE POLICY "Staff can view and insert whatsapp logs"
  ON public.whatsapp_logs FOR ALL
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff']))
  WITH CHECK (
    opt_in_verified = true
    AND public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
  );

CREATE POLICY "Staff can manage products in accessible branches"
  ON public.products FOR ALL
  USING (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  )
  WITH CHECK (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  );

CREATE POLICY "Staff can manage stock movements in accessible branches"
  ON public.stock_movements FOR ALL
  USING (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  )
  WITH CHECK (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  );


-- ============================================================================
-- FILE: 0007_expenses_storage_multibranch.sql
-- ============================================================================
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


-- ============================================================================
-- FILE: 0008_super_admin_marketplace_ai.sql
-- ============================================================================
-- GYMFOX Phase 8 Migration: MERU Super Admin SaaS Subscriptions & Gym Discovery Marketplace

CREATE TABLE IF NOT EXISTS public.saas_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL UNIQUE REFERENCES public.gyms(id) ON DELETE CASCADE,
  plan_tier text NOT NULL DEFAULT 'starter' CHECK (plan_tier IN ('starter', 'growth', 'enterprise')),
  status text NOT NULL DEFAULT 'trial' CHECK (status IN ('active', 'trial', 'past_due', 'suspended')),
  current_period_end timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
  quotas jsonb NOT NULL DEFAULT '{"max_branches": 1, "max_members": 250}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_saas_subscriptions_updated_at
  BEFORE UPDATE ON public.saas_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.marketplace_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL UNIQUE REFERENCES public.gyms(id) ON DELETE CASCADE,
  is_published boolean NOT NULL DEFAULT false,
  headline text NOT NULL,
  description text NOT NULL DEFAULT '',
  city text NOT NULL,
  area text NOT NULL DEFAULT '',
  amenities text[] NOT NULL DEFAULT '{}'::text[],
  gallery_paths text[] NOT NULL DEFAULT '{}'::text[],
  starting_price numeric(12, 2) NOT NULL DEFAULT 0 CHECK (starting_price >= 0),
  latitude numeric(9, 6),
  longitude numeric(9, 6),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_marketplace_city_pub
  ON public.marketplace_listings(city, is_published);

CREATE TRIGGER trg_marketplace_listings_updated_at
  BEFORE UPDATE ON public.marketplace_listings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.saas_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saas_subscriptions FORCE ROW LEVEL SECURITY;

ALTER TABLE public.marketplace_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_listings FORCE ROW LEVEL SECURITY;

-- SaaS Subscriptions Policies
CREATE POLICY "Owners and super admin can view saas subscriptions"
  ON public.saas_subscriptions FOR SELECT
  USING (
    public.has_gym_role(gym_id, ARRAY['gym_owner'])
    OR public.is_meru_super_admin()
  );

CREATE POLICY "Only MERU super admin can manage saas subscriptions"
  ON public.saas_subscriptions FOR ALL
  USING (public.is_meru_super_admin())
  WITH CHECK (public.is_meru_super_admin());

-- Marketplace Policies
CREATE POLICY "Public can view published listings of active gyms"
  ON public.marketplace_listings FOR SELECT
  USING (
    (
      is_published = true
      AND EXISTS (
        SELECT 1 FROM public.gyms g
        WHERE g.id = gym_id AND g.status IN ('active', 'trial')
      )
    )
    OR public.has_gym_role(gym_id, ARRAY['gym_owner'])
    OR public.is_meru_super_admin()
  );

CREATE POLICY "Gym owners can manage their marketplace listing"
  ON public.marketplace_listings FOR ALL
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner']))
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner']));

-- Safe public trial enquiry routing RPC
CREATE OR REPLACE FUNCTION public.submit_marketplace_trial_enquiry(
  p_gym_id uuid,
  p_full_name text,
  p_phone text,
  p_email text DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_branch_id uuid;
  v_enquiry_id uuid;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.marketplace_listings
    WHERE gym_id = p_gym_id AND is_published = true
  ) THEN
    RAISE EXCEPTION 'Gym is not published on marketplace';
  END IF;

  SELECT id INTO v_branch_id
  FROM public.branches
  WHERE gym_id = p_gym_id AND status = 'active'
  ORDER BY is_default DESC, created_at ASC
  LIMIT 1;

  IF v_branch_id IS NULL THEN
    RAISE EXCEPTION 'No active branch available';
  END IF;

  INSERT INTO public.enquiries (gym_id, branch_id, full_name, phone, email, source, stage, notes)
  VALUES (p_gym_id, v_branch_id, p_full_name, p_phone, p_email, 'marketplace', 'new', p_notes)
  RETURNING id INTO v_enquiry_id;

  RETURN v_enquiry_id;
END;
$$;


