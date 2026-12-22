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
