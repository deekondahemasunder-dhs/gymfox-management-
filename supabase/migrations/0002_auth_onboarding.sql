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
