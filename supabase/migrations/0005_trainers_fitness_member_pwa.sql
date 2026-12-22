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
