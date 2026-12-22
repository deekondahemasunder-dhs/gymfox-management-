-- GYMFOX Phase 9 Hardening Migration:
-- 1. Fix mutable search_path on set_updated_at()
-- 2. Restrict SECURITY DEFINER function execution privileges
-- 3. Add missing RLS policies on member_trainer_assignments & trainer_sessions
-- 4. Fix auth_rls_initplan ((select auth.uid())) & eliminate multiple_permissive_policies
-- 5. Add covering indexes for foreign keys

-- 1. Immutable search_path on trigger helper
ALTER FUNCTION public.set_updated_at() SET search_path = public;

-- 2. Lock down SECURITY DEFINER functions
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.complete_gym_onboarding(
  text, text, char, text, text, text, text, text, jsonb
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_gym_onboarding(
  text, text, char, text, text, text, text, text, jsonb
) TO authenticated;

REVOKE ALL ON FUNCTION public.is_meru_super_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_meru_super_admin() TO authenticated;

REVOKE ALL ON FUNCTION public.auth_gym_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.auth_gym_ids() TO authenticated;

REVOKE ALL ON FUNCTION public.has_gym_role(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_gym_role(uuid, text[]) TO authenticated;

REVOKE ALL ON FUNCTION public.can_access_branch(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_branch(uuid, uuid) TO authenticated;

-- 3. Missing policies for member_trainer_assignments & trainer_sessions
CREATE POLICY "Staff and trainers can view trainer assignments"
  ON public.member_trainer_assignments FOR SELECT TO authenticated
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff', 'trainer']));

CREATE POLICY "Owners and managers can insert trainer assignments"
  ON public.member_trainer_assignments FOR INSERT TO authenticated
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager']));

CREATE POLICY "Owners and managers can update trainer assignments"
  ON public.member_trainer_assignments FOR UPDATE TO authenticated
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager']))
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager']));

CREATE POLICY "Owners and managers can delete trainer assignments"
  ON public.member_trainer_assignments FOR DELETE TO authenticated
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager']));

CREATE POLICY "Staff and trainers can view trainer sessions"
  ON public.trainer_sessions FOR SELECT TO authenticated
  USING (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff', 'trainer'])
    AND public.can_access_branch(gym_id, branch_id)
  );

CREATE POLICY "Staff and trainers can insert trainer sessions"
  ON public.trainer_sessions FOR INSERT TO authenticated
  WITH CHECK (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'trainer'])
    AND public.can_access_branch(gym_id, branch_id)
  );

CREATE POLICY "Staff and trainers can update trainer sessions"
  ON public.trainer_sessions FOR UPDATE TO authenticated
  USING (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'trainer'])
    AND public.can_access_branch(gym_id, branch_id)
  )
  WITH CHECK (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'trainer'])
    AND public.can_access_branch(gym_id, branch_id)
  );

-- 4. Fix auth_rls_initplan ((select auth.uid())) & eliminate multiple permissive SELECT policies
-- Profiles
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING (id = (select auth.uid()) OR public.is_meru_super_admin());

DROP POLICY IF EXISTS "Users can update own non-privileged profile" ON public.profiles;
CREATE POLICY "Users can update own non-privileged profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = (select auth.uid()))
  WITH CHECK (
    id = (select auth.uid())
    AND is_super_admin = (SELECT p.is_super_admin FROM public.profiles p WHERE p.id = (select auth.uid()))
  );

-- Branches (split FOR ALL into INSERT/UPDATE/DELETE so SELECT has 1 policy)
DROP POLICY IF EXISTS "Owners can manage branches" ON public.branches;
CREATE POLICY "Owners can insert branches"
  ON public.branches FOR INSERT TO authenticated
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner']));
CREATE POLICY "Owners can update branches"
  ON public.branches FOR UPDATE TO authenticated
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner']))
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner']));
CREATE POLICY "Owners can delete branches"
  ON public.branches FOR DELETE TO authenticated
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner']));

-- Gym Users
DROP POLICY IF EXISTS "Gym users can view members in their gym" ON public.gym_users;
CREATE POLICY "Gym users can view members in their gym"
  ON public.gym_users FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    OR public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager'])
    OR public.is_meru_super_admin()
  );

DROP POLICY IF EXISTS "Owners can manage gym users" ON public.gym_users;
CREATE POLICY "Owners can insert gym users"
  ON public.gym_users FOR INSERT TO authenticated
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner']));
CREATE POLICY "Owners can update gym users"
  ON public.gym_users FOR UPDATE TO authenticated
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner']))
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner']));
CREATE POLICY "Owners can delete gym users"
  ON public.gym_users FOR DELETE TO authenticated
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner']));

-- Membership Plans
DROP POLICY IF EXISTS "Owners and managers can manage plans" ON public.membership_plans;
CREATE POLICY "Owners and managers can insert plans"
  ON public.membership_plans FOR INSERT TO authenticated
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager']));
CREATE POLICY "Owners and managers can update plans"
  ON public.membership_plans FOR UPDATE TO authenticated
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager']))
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager']));
CREATE POLICY "Owners and managers can delete plans"
  ON public.membership_plans FOR DELETE TO authenticated
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager']));

-- Members
DROP POLICY IF EXISTS "Staff and self can view members" ON public.members;
CREATE POLICY "Staff and self can view members"
  ON public.members FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    OR (
      public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff', 'trainer'])
      AND public.can_access_branch(gym_id, branch_id)
    )
    OR public.is_meru_super_admin()
  );

DROP POLICY IF EXISTS "Staff can manage members in accessible branches" ON public.members;
CREATE POLICY "Staff can insert members"
  ON public.members FOR INSERT TO authenticated
  WITH CHECK (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  );
CREATE POLICY "Staff can update members"
  ON public.members FOR UPDATE TO authenticated
  USING (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  )
  WITH CHECK (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  );

-- Member Subscriptions
DROP POLICY IF EXISTS "Staff and self can view subscriptions" ON public.member_subscriptions;
CREATE POLICY "Staff and self can view subscriptions"
  ON public.member_subscriptions FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.members m
      WHERE m.id = member_id AND m.user_id = (select auth.uid())
    )
    OR (
      public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff', 'trainer'])
      AND public.can_access_branch(gym_id, branch_id)
    )
    OR public.is_meru_super_admin()
  );

DROP POLICY IF EXISTS "Staff can manage subscriptions in accessible branches" ON public.member_subscriptions;
CREATE POLICY "Staff can insert subscriptions"
  ON public.member_subscriptions FOR INSERT TO authenticated
  WITH CHECK (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  );
CREATE POLICY "Staff can update subscriptions"
  ON public.member_subscriptions FOR UPDATE TO authenticated
  USING (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  )
  WITH CHECK (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  );

-- Invoices
DROP POLICY IF EXISTS "Staff and self can view invoices" ON public.invoices;
CREATE POLICY "Staff and self can view invoices"
  ON public.invoices FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.members m
      WHERE m.id = member_id AND m.user_id = (select auth.uid())
    )
    OR (
      public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
      AND public.can_access_branch(gym_id, branch_id)
    )
    OR public.is_meru_super_admin()
  );

DROP POLICY IF EXISTS "Staff can manage invoices in accessible branches" ON public.invoices;
CREATE POLICY "Staff can insert invoices"
  ON public.invoices FOR INSERT TO authenticated
  WITH CHECK (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  );
CREATE POLICY "Staff can update invoices"
  ON public.invoices FOR UPDATE TO authenticated
  USING (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  )
  WITH CHECK (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  );

-- Payments
DROP POLICY IF EXISTS "Staff and self can view payments" ON public.payments;
CREATE POLICY "Staff and self can view payments"
  ON public.payments FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.invoices inv
      JOIN public.members m ON m.id = inv.member_id
      WHERE inv.id = invoice_id AND m.user_id = (select auth.uid())
    )
    OR (
      public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
      AND public.can_access_branch(gym_id, branch_id)
    )
    OR public.is_meru_super_admin()
  );

-- Attendance Logs
DROP POLICY IF EXISTS "Staff and self can view attendance" ON public.attendance_logs;
CREATE POLICY "Staff and self can view attendance"
  ON public.attendance_logs FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.members m
      WHERE m.id = member_id AND m.user_id = (select auth.uid())
    )
    OR (
      public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff', 'trainer'])
      AND public.can_access_branch(gym_id, branch_id)
    )
    OR public.is_meru_super_admin()
  );

-- Trainers, Workout Plans, Diet Plans, Fitness Assignments, Progress Logs
DROP POLICY IF EXISTS "Owners and managers can manage trainers" ON public.trainers;
CREATE POLICY "Owners and managers can insert trainers"
  ON public.trainers FOR INSERT TO authenticated
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager']));
CREATE POLICY "Owners and managers can update trainers"
  ON public.trainers FOR UPDATE TO authenticated
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager']))
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager']));

DROP POLICY IF EXISTS "Staff and trainers can manage workout plans" ON public.workout_plans;
CREATE POLICY "Staff and trainers can insert workout plans"
  ON public.workout_plans FOR INSERT TO authenticated
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'trainer']));
CREATE POLICY "Staff and trainers can update workout plans"
  ON public.workout_plans FOR UPDATE TO authenticated
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'trainer']))
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'trainer']));

DROP POLICY IF EXISTS "Staff and trainers can manage diet plans" ON public.diet_plans;
CREATE POLICY "Staff and trainers can insert diet plans"
  ON public.diet_plans FOR INSERT TO authenticated
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'trainer']));
CREATE POLICY "Staff and trainers can update diet plans"
  ON public.diet_plans FOR UPDATE TO authenticated
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'trainer']))
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'trainer']));

DROP POLICY IF EXISTS "Staff and self can view fitness assignments" ON public.member_fitness_assignments;
CREATE POLICY "Staff and self can view fitness assignments"
  ON public.member_fitness_assignments FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.members m WHERE m.id = member_id AND m.user_id = (select auth.uid()))
    OR public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'trainer'])
  );

DROP POLICY IF EXISTS "Staff and self can manage progress logs" ON public.member_progress_logs;
CREATE POLICY "Staff and self can view progress logs"
  ON public.member_progress_logs FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.members m WHERE m.id = member_id AND m.user_id = (select auth.uid()))
    OR public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'trainer'])
  );
CREATE POLICY "Staff and self can insert progress logs"
  ON public.member_progress_logs FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.members m WHERE m.id = member_id AND m.user_id = (select auth.uid()))
    OR public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'trainer'])
  );

-- Expenses, SaaS Subscriptions, Marketplace Listings (split FOR ALL into write policies)
DROP POLICY IF EXISTS "Owners and managers can manage expenses in accessible branches" ON public.expenses;
CREATE POLICY "Owners and managers can insert expenses"
  ON public.expenses FOR INSERT TO authenticated
  WITH CHECK (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager'])
    AND public.can_access_branch(gym_id, branch_id)
  );
CREATE POLICY "Owners and managers can update expenses"
  ON public.expenses FOR UPDATE TO authenticated
  USING (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager'])
    AND public.can_access_branch(gym_id, branch_id)
  )
  WITH CHECK (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager'])
    AND public.can_access_branch(gym_id, branch_id)
  );

DROP POLICY IF EXISTS "Only MERU super admin can manage saas subscriptions" ON public.saas_subscriptions;
CREATE POLICY "Only MERU super admin can insert saas subscriptions"
  ON public.saas_subscriptions FOR INSERT TO authenticated
  WITH CHECK (public.is_meru_super_admin());
CREATE POLICY "Only MERU super admin can update saas subscriptions"
  ON public.saas_subscriptions FOR UPDATE TO authenticated
  USING (public.is_meru_super_admin())
  WITH CHECK (public.is_meru_super_admin());

DROP POLICY IF EXISTS "Gym owners can manage their marketplace listing" ON public.marketplace_listings;
CREATE POLICY "Gym owners can insert marketplace listing"
  ON public.marketplace_listings FOR INSERT TO authenticated
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner']));
CREATE POLICY "Gym owners can update marketplace listing"
  ON public.marketplace_listings FOR UPDATE TO authenticated
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner']))
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner']));

-- 5. Covering indexes for unindexed foreign keys
CREATE INDEX IF NOT EXISTS idx_attendance_branch ON public.attendance_logs(branch_id);
CREATE INDEX IF NOT EXISTS idx_attendance_recorded_by ON public.attendance_logs(recorded_by);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON public.audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_diet_plans_gym ON public.diet_plans(gym_id);
CREATE INDEX IF NOT EXISTS idx_diet_plans_created_by ON public.diet_plans(created_by);
CREATE INDEX IF NOT EXISTS idx_enquiries_branch ON public.enquiries(branch_id);
CREATE INDEX IF NOT EXISTS idx_enquiries_assigned_to ON public.enquiries(assigned_to);
CREATE INDEX IF NOT EXISTS idx_enquiries_converted_member ON public.enquiries(converted_member_id);
CREATE INDEX IF NOT EXISTS idx_expenses_recorded_by ON public.expenses(recorded_by);
CREATE INDEX IF NOT EXISTS idx_gym_users_branch ON public.gym_users(branch_id);
CREATE INDEX IF NOT EXISTS idx_gyms_owner ON public.gyms(owner_id);
CREATE INDEX IF NOT EXISTS idx_invoices_branch ON public.invoices(branch_id);
CREATE INDEX IF NOT EXISTS idx_invoices_subscription ON public.invoices(subscription_id);
CREATE INDEX IF NOT EXISTS idx_mfa_gym ON public.member_fitness_assignments(gym_id);
CREATE INDEX IF NOT EXISTS idx_mfa_member ON public.member_fitness_assignments(member_id);
CREATE INDEX IF NOT EXISTS idx_mfa_workout ON public.member_fitness_assignments(workout_plan_id);
CREATE INDEX IF NOT EXISTS idx_mfa_diet ON public.member_fitness_assignments(diet_plan_id);
CREATE INDEX IF NOT EXISTS idx_mfa_assigned_by ON public.member_fitness_assignments(assigned_by);
CREATE INDEX IF NOT EXISTS idx_progress_gym ON public.member_progress_logs(gym_id);
CREATE INDEX IF NOT EXISTS idx_member_subs_branch ON public.member_subscriptions(branch_id);
CREATE INDEX IF NOT EXISTS idx_member_subs_plan ON public.member_subscriptions(plan_id);
CREATE INDEX IF NOT EXISTS idx_members_user ON public.members(user_id);
CREATE INDEX IF NOT EXISTS idx_mta_gym ON public.member_trainer_assignments(gym_id);
CREATE INDEX IF NOT EXISTS idx_mta_member ON public.member_trainer_assignments(member_id);
CREATE INDEX IF NOT EXISTS idx_mta_trainer ON public.member_trainer_assignments(trainer_id);
CREATE INDEX IF NOT EXISTS idx_payments_branch ON public.payments(branch_id);
CREATE INDEX IF NOT EXISTS idx_payments_recorded_by ON public.payments(recorded_by);
CREATE INDEX IF NOT EXISTS idx_plans_branch ON public.membership_plans(branch_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_gym ON public.stock_movements(gym_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_branch ON public.stock_movements(branch_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_product ON public.stock_movements(product_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_invoice ON public.stock_movements(reference_invoice_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_recorded_by ON public.stock_movements(recorded_by);
CREATE INDEX IF NOT EXISTS idx_trainer_sessions_gym ON public.trainer_sessions(gym_id);
CREATE INDEX IF NOT EXISTS idx_trainer_sessions_branch ON public.trainer_sessions(branch_id);
CREATE INDEX IF NOT EXISTS idx_trainer_sessions_trainer ON public.trainer_sessions(trainer_id);
CREATE INDEX IF NOT EXISTS idx_trainer_sessions_member ON public.trainer_sessions(member_id);
CREATE INDEX IF NOT EXISTS idx_trainers_branch ON public.trainers(branch_id);
CREATE INDEX IF NOT EXISTS idx_trainers_user ON public.trainers(user_id);
CREATE INDEX IF NOT EXISTS idx_workout_plans_gym ON public.workout_plans(gym_id);
CREATE INDEX IF NOT EXISTS idx_workout_plans_created_by ON public.workout_plans(created_by);
