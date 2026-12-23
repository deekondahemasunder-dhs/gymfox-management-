-- Apply after 0009. Existing data is preserved. Validate the scoped foreign keys
-- after reconciling legacy rows that contain mismatched references.
CREATE OR REPLACE FUNCTION public.auth_gym_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT gu.gym_id FROM public.gym_users gu
  JOIN public.gyms g ON g.id = gu.gym_id
  WHERE gu.user_id = (SELECT auth.uid()) AND gu.status = 'active'
    AND g.status IN ('active', 'trial')
$$;

CREATE OR REPLACE FUNCTION public.has_gym_role(target_gym_id uuid, allowed_roles text[])
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.gym_users gu
    JOIN public.gyms g ON g.id = gu.gym_id
    WHERE gu.gym_id = target_gym_id AND gu.user_id = (SELECT auth.uid())
      AND gu.status = 'active' AND g.status IN ('active', 'trial')
      AND gu.role = ANY(allowed_roles)
      AND (gu.role IN ('gym_owner', 'member') OR EXISTS (
        SELECT 1 FROM public.branches b
        WHERE b.id = gu.branch_id AND b.gym_id = gu.gym_id AND b.status = 'active'
      ))
  )
$$;

CREATE OR REPLACE FUNCTION public.can_access_branch(target_gym_id uuid, target_branch_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.gym_users gu
    JOIN public.gyms g ON g.id = gu.gym_id
    JOIN public.branches b ON b.gym_id = g.id AND b.id = target_branch_id
    WHERE gu.gym_id = target_gym_id AND gu.user_id = (SELECT auth.uid())
      AND gu.status = 'active' AND g.status IN ('active', 'trial')
      AND (gu.role = 'gym_owner' OR (gu.branch_id = b.id AND b.status = 'active'))
  )
$$;

-- Allow ordinary profile updates through the existing RLS policy.
REVOKE UPDATE ON public.profiles, public.gyms FROM PUBLIC, anon, authenticated;
GRANT UPDATE (full_name, phone, avatar_url) ON public.profiles TO authenticated;
-- Preserve owner-managed settings while reserving platform state and billing currency.
GRANT UPDATE (name, slug, logo_path, timezone) ON public.gyms TO authenticated;

CREATE FUNCTION public.set_meru_gym_status(p_gym_id uuid, p_status text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_meru_super_admin() THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'MERU administrator required.';
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('active', 'suspended', 'trial') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid gym status.';
  END IF;

  UPDATE public.gyms SET status = p_status WHERE id = p_gym_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Gym unavailable.';
  END IF;

  INSERT INTO public.audit_logs (gym_id, actor_id, action, entity_type, entity_id)
  VALUES (p_gym_id, auth.uid(), 'meru.tenant_' || p_status, 'gym', p_gym_id::text);
END;
$$;
REVOKE ALL ON FUNCTION public.set_meru_gym_status(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_meru_gym_status(uuid, text) TO authenticated;

DROP POLICY "Staff and self can view members" ON public.members;
CREATE POLICY "Staff and active members can view members"
  ON public.members FOR SELECT TO authenticated
  USING (
    (user_id = (SELECT auth.uid()) AND public.has_gym_role(gym_id, ARRAY['member']))
    OR (
      public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff', 'trainer'])
      AND public.can_access_branch(gym_id, branch_id)
    )
    OR public.is_meru_super_admin()
  );

-- Scope member-self reads even where legacy foreign keys have not been validated.
DROP POLICY "Staff and self can view subscriptions" ON public.member_subscriptions;
CREATE POLICY "Staff and active members can view subscriptions"
  ON public.member_subscriptions FOR SELECT TO authenticated
  USING (
    (public.has_gym_role(gym_id, ARRAY['member']) AND EXISTS (
      SELECT 1 FROM public.members m
      WHERE m.id = member_subscriptions.member_id AND m.gym_id = member_subscriptions.gym_id
        AND m.user_id = (SELECT auth.uid())
    ))
    OR (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff', 'trainer'])
      AND public.can_access_branch(gym_id, branch_id))
    OR public.is_meru_super_admin()
  );

DROP POLICY "Staff and self can view invoices" ON public.invoices;
CREATE POLICY "Staff and active members can view invoices"
  ON public.invoices FOR SELECT TO authenticated
  USING (
    (public.has_gym_role(gym_id, ARRAY['member']) AND EXISTS (
      SELECT 1 FROM public.members m
      WHERE m.id = invoices.member_id AND m.gym_id = invoices.gym_id
        AND m.user_id = (SELECT auth.uid())
    ))
    OR (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
      AND public.can_access_branch(gym_id, branch_id))
    OR public.is_meru_super_admin()
  );

DROP POLICY "Staff and self can view attendance" ON public.attendance_logs;
CREATE POLICY "Staff and active members can view attendance"
  ON public.attendance_logs FOR SELECT TO authenticated
  USING (
    (public.has_gym_role(gym_id, ARRAY['member']) AND EXISTS (
      SELECT 1 FROM public.members m
      WHERE m.id = attendance_logs.member_id AND m.gym_id = attendance_logs.gym_id
        AND m.user_id = (SELECT auth.uid())
    ))
    OR (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff', 'trainer'])
      AND public.can_access_branch(gym_id, branch_id))
    OR public.is_meru_super_admin()
  );

CREATE POLICY "Payment reads respect invoice scope"
  ON public.payments AS RESTRICTIVE FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.invoices i
    WHERE i.id = payments.invoice_id AND i.gym_id = payments.gym_id AND i.branch_id = payments.branch_id
  ));

-- Ensure staff can only write records linked to a member in the applicable branch.
CREATE POLICY "Invoice member must match invoice branch"
  ON public.invoices AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    member_id IS NULL OR EXISTS (
      SELECT 1 FROM public.members m
      WHERE m.id = invoices.member_id AND m.gym_id = invoices.gym_id
        AND m.branch_id = invoices.branch_id
    )
  );

CREATE POLICY "Attendance member must match check-in branch"
  ON public.attendance_logs AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.members m
    WHERE m.id = attendance_logs.member_id AND m.gym_id = attendance_logs.gym_id
      AND m.branch_id = attendance_logs.branch_id
  ));

DROP POLICY "Gym users can view trainers" ON public.trainers;
CREATE POLICY "Staff can view trainers in their branch"
  ON public.trainers FOR SELECT TO authenticated
  USING (
    (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff', 'trainer'])
     AND public.can_access_branch(gym_id, branch_id))
    OR public.is_meru_super_admin()
  );
CREATE POLICY "Trainer writes must use an accessible branch"
  ON public.trainers AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.can_access_branch(gym_id, branch_id) OR public.is_meru_super_admin())
  WITH CHECK (public.can_access_branch(gym_id, branch_id));

CREATE POLICY "Trainer assignment access respects member and trainer scope"
  ON public.member_trainer_assignments AS RESTRICTIVE FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.members m
      WHERE m.id = member_trainer_assignments.member_id AND m.gym_id = member_trainer_assignments.gym_id
        AND public.can_access_branch(m.gym_id, m.branch_id)
    )
    AND EXISTS (
      SELECT 1 FROM public.trainers t
      WHERE t.id = member_trainer_assignments.trainer_id AND t.gym_id = member_trainer_assignments.gym_id
        AND (NOT public.has_gym_role(t.gym_id, ARRAY['trainer']) OR t.user_id = (SELECT auth.uid()))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.members m
      WHERE m.id = member_trainer_assignments.member_id AND m.gym_id = member_trainer_assignments.gym_id
        AND public.can_access_branch(m.gym_id, m.branch_id)
    )
    AND EXISTS (
      SELECT 1 FROM public.trainers t
      WHERE t.id = member_trainer_assignments.trainer_id AND t.gym_id = member_trainer_assignments.gym_id
        AND public.can_access_branch(t.gym_id, t.branch_id)
    )
  );

CREATE POLICY "Trainer sessions respect trainer identity"
  ON public.trainer_sessions AS RESTRICTIVE FOR ALL TO authenticated
  USING (
    NOT public.has_gym_role(gym_id, ARRAY['trainer']) OR EXISTS (
      SELECT 1 FROM public.trainers t
      WHERE t.id = trainer_sessions.trainer_id AND t.gym_id = trainer_sessions.gym_id
        AND t.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    NOT public.has_gym_role(gym_id, ARRAY['trainer']) OR EXISTS (
      SELECT 1 FROM public.trainers t
      WHERE t.id = trainer_sessions.trainer_id AND t.gym_id = trainer_sessions.gym_id
        AND t.user_id = (SELECT auth.uid())
    )
  );

-- These tables lack a branch column. Resolve the accessible member and, for
-- trainers, require an active assignment visible under the policy above.
CREATE FUNCTION public.can_access_fitness_member(p_gym_id uuid, p_member_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.members m WHERE m.id = p_member_id AND m.gym_id = p_gym_id
      AND (
        (m.user_id = (SELECT auth.uid()) AND public.has_gym_role(m.gym_id, ARRAY['member']))
        OR (public.has_gym_role(m.gym_id, ARRAY['gym_owner', 'branch_manager'])
          AND public.can_access_branch(m.gym_id, m.branch_id))
        OR (public.has_gym_role(m.gym_id, ARRAY['trainer']) AND EXISTS (
          SELECT 1 FROM public.member_trainer_assignments a
          WHERE a.gym_id = m.gym_id AND a.member_id = m.id AND a.status = 'active'
        ))
      )
  )
$$;
REVOKE ALL ON FUNCTION public.can_access_fitness_member(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_fitness_member(uuid, uuid) TO authenticated;

CREATE POLICY "Fitness assignments respect member access"
  ON public.member_fitness_assignments AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.can_access_fitness_member(gym_id, member_id));
CREATE POLICY "Progress respects member access"
  ON public.member_progress_logs AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.can_access_fitness_member(gym_id, member_id))
  WITH CHECK (public.can_access_fitness_member(gym_id, member_id));

CREATE POLICY "Members read assigned workout plans"
  ON public.workout_plans AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    NOT public.has_gym_role(gym_id, ARRAY['member']) OR EXISTS (
      SELECT 1 FROM public.member_fitness_assignments a
      WHERE a.gym_id = workout_plans.gym_id AND a.workout_plan_id = workout_plans.id AND a.is_active
    )
  );
CREATE POLICY "Members read assigned diet plans"
  ON public.diet_plans AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    NOT public.has_gym_role(gym_id, ARRAY['member']) OR EXISTS (
      SELECT 1 FROM public.member_fitness_assignments a
      WHERE a.gym_id = diet_plans.gym_id AND a.diet_plan_id = diet_plans.id AND a.is_active
    )
  );

-- Gym-wide plans remain visible to authorized gym users. A branch manager
-- can manage plans for their assigned branch.
CREATE POLICY "Plan access respects branch scope"
  ON public.membership_plans AS RESTRICTIVE FOR SELECT TO authenticated
  USING (branch_id IS NULL OR public.can_access_branch(gym_id, branch_id)
    OR public.is_meru_super_admin());

CREATE POLICY "Plan creation respects branch scope"
  ON public.membership_plans AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner'])
    OR (branch_id IS NOT NULL AND public.can_access_branch(gym_id, branch_id)));

CREATE POLICY "Plan updates respect branch scope"
  ON public.membership_plans AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner'])
    OR (branch_id IS NOT NULL AND public.can_access_branch(gym_id, branch_id)))
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner'])
    OR (branch_id IS NOT NULL AND public.can_access_branch(gym_id, branch_id)));

CREATE POLICY "Plan removal respects branch scope"
  ON public.membership_plans AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner'])
    OR (branch_id IS NOT NULL AND public.can_access_branch(gym_id, branch_id)));

CREATE POLICY "New subscriptions match member and plan scope"
  ON public.member_subscriptions AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.members m
      WHERE m.id = member_subscriptions.member_id AND m.gym_id = member_subscriptions.gym_id
        AND m.branch_id = member_subscriptions.branch_id
    )
    AND EXISTS (
      SELECT 1 FROM public.membership_plans p
      WHERE p.id = member_subscriptions.plan_id AND p.gym_id = member_subscriptions.gym_id
        AND p.is_active AND (p.branch_id IS NULL OR p.branch_id = member_subscriptions.branch_id)
    )
  );

CREATE FUNCTION public.enroll_gym_member(
  p_gym_id uuid, p_branch_id uuid, p_plan_id uuid, p_name text, p_phone text,
  p_email text, p_gender text, p_start_date date
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_plan public.membership_plans%ROWTYPE;
  v_member_id uuid;
  v_code text := 'GF-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 12));
  v_end_date date;
BEGIN
  IF v_user IS NULL OR NOT public.has_gym_role(p_gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
     OR NOT public.can_access_branch(p_gym_id, p_branch_id)
     OR NOT EXISTS (SELECT 1 FROM public.branches WHERE id = p_branch_id AND gym_id = p_gym_id AND status = 'active') THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Insufficient permissions for this branch.';
  END IF;
  IF p_name IS NULL OR char_length(trim(p_name)) NOT BETWEEN 2 AND 80
     OR p_phone IS NULL OR char_length(trim(p_phone)) NOT BETWEEN 7 AND 20
     OR p_start_date IS NULL OR NOT isfinite(p_start_date) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid member details.';
  END IF;

  SELECT * INTO v_plan FROM public.membership_plans
  WHERE id = p_plan_id AND gym_id = p_gym_id AND is_active
    AND (branch_id IS NULL OR branch_id = p_branch_id) FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Membership plan unavailable for this branch.';
  END IF;
  v_end_date := p_start_date + v_plan.duration_days;

  INSERT INTO public.members (gym_id, branch_id, member_code, full_name, phone, email, gender, status)
  VALUES (p_gym_id, p_branch_id, v_code, trim(p_name), trim(p_phone), nullif(trim(p_email), ''), p_gender, 'active')
  RETURNING id INTO v_member_id;

  INSERT INTO public.member_subscriptions (gym_id, branch_id, member_id, plan_id, start_date, end_date, status)
  VALUES (p_gym_id, p_branch_id, v_member_id, v_plan.id, p_start_date, v_end_date, 'active');

  INSERT INTO public.audit_logs (gym_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (p_gym_id, v_user, 'member.created', 'member', v_member_id::text,
    jsonb_build_object('memberCode', v_code, 'planId', v_plan.id));
  RETURN jsonb_build_object('id', v_member_id, 'memberCode', v_code, 'planName', v_plan.name, 'endDate', v_end_date);
END;
$$;
REVOKE ALL ON FUNCTION public.enroll_gym_member(uuid, uuid, uuid, text, text, text, text, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enroll_gym_member(uuid, uuid, uuid, text, text, text, text, date) TO authenticated;

-- Preserve the published marketplace read without granting anonymous access
-- to private gym rows or to the authenticated policy helpers.
CREATE FUNCTION public.has_public_marketplace_gym(p_gym_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.gyms g
    JOIN public.marketplace_listings listing ON listing.gym_id = g.id
    WHERE g.id = p_gym_id AND g.status IN ('active', 'trial') AND listing.is_published
  )
$$;
REVOKE ALL ON FUNCTION public.has_public_marketplace_gym(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_public_marketplace_gym(uuid) TO anon, authenticated;

DROP POLICY "Public can view published listings of active gyms" ON public.marketplace_listings;
CREATE POLICY "Public can view published listings of active gyms"
  ON public.marketplace_listings FOR SELECT TO anon, authenticated
  USING (is_published AND public.has_public_marketplace_gym(gym_id));
CREATE POLICY "Owners and MERU can view their listings"
  ON public.marketplace_listings FOR SELECT TO authenticated
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner']) OR public.is_meru_super_admin());

-- The trial endpoint remains unavailable while the directory is in preview.
REVOKE EXECUTE ON FUNCTION public.submit_marketplace_trial_enquiry(uuid, text, text, text, text)
  FROM PUBLIC, anon, authenticated;

-- Only owners see legacy gym-level private files. Branch staff need a
-- path of gym_id/branch_id/... and membership in that branch.
CREATE FUNCTION public.can_access_gym_private_object(object_name text)
RETURNS boolean
LANGUAGE sql STABLE SET search_path = ''
AS $$
  SELECT CASE
    WHEN split_part(object_name, '/', 1) !~ '^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$'
      THEN false
    WHEN public.has_gym_role(split_part(object_name, '/', 1)::uuid, ARRAY['gym_owner'])
      THEN true
    WHEN split_part(object_name, '/', 2) !~ '^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$'
      THEN false
    ELSE public.has_gym_role(split_part(object_name, '/', 1)::uuid, ARRAY['branch_manager', 'staff'])
      AND public.can_access_branch(split_part(object_name, '/', 1)::uuid, split_part(object_name, '/', 2)::uuid)
  END
$$;
REVOKE ALL ON FUNCTION public.can_access_gym_private_object(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_gym_private_object(text) TO authenticated;

DROP POLICY "Gym staff can access their private gym bucket" ON storage.objects;
CREATE POLICY "Staff can access scoped private gym files"
  ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'gym-private' AND public.can_access_gym_private_object(name))
  WITH CHECK (bucket_id = 'gym-private' AND public.can_access_gym_private_object(name));

-- Keep existing PostgREST relationship names and deletion semantics.
ALTER TABLE public.branches ADD UNIQUE (gym_id, id);
ALTER TABLE public.members ADD UNIQUE (gym_id, id);
ALTER TABLE public.membership_plans ADD UNIQUE (gym_id, id);
ALTER TABLE public.member_subscriptions ADD UNIQUE (gym_id, branch_id, id);
ALTER TABLE public.invoices ADD UNIQUE (gym_id, branch_id, id);
ALTER TABLE public.trainers ADD UNIQUE (gym_id, id);
ALTER TABLE public.trainers ADD UNIQUE (gym_id, branch_id, id);
ALTER TABLE public.workout_plans ADD UNIQUE (gym_id, id);
ALTER TABLE public.diet_plans ADD UNIQUE (gym_id, id);
ALTER TABLE public.products ADD UNIQUE (gym_id, branch_id, id);

ALTER TABLE public.gym_users
  DROP CONSTRAINT gym_users_branch_id_fkey,
  ADD CONSTRAINT gym_users_branch_id_fkey
    FOREIGN KEY (gym_id, branch_id) REFERENCES public.branches(gym_id, id)
    ON DELETE SET NULL (branch_id) NOT VALID;

ALTER TABLE public.membership_plans
  DROP CONSTRAINT membership_plans_branch_id_fkey,
  ADD CONSTRAINT membership_plans_branch_id_fkey
    FOREIGN KEY (gym_id, branch_id) REFERENCES public.branches(gym_id, id)
    ON DELETE SET NULL (branch_id) NOT VALID;

ALTER TABLE public.members
  DROP CONSTRAINT members_branch_id_fkey,
  ADD CONSTRAINT members_branch_id_fkey
    FOREIGN KEY (gym_id, branch_id) REFERENCES public.branches(gym_id, id)
    ON DELETE RESTRICT NOT VALID;

ALTER TABLE public.member_subscriptions
  DROP CONSTRAINT member_subscriptions_branch_id_fkey,
  ADD CONSTRAINT member_subscriptions_branch_id_fkey
    FOREIGN KEY (gym_id, branch_id) REFERENCES public.branches(gym_id, id)
    ON DELETE RESTRICT NOT VALID;

ALTER TABLE public.member_subscriptions
  DROP CONSTRAINT member_subscriptions_member_id_fkey,
  ADD CONSTRAINT member_subscriptions_member_id_fkey
    FOREIGN KEY (gym_id, member_id) REFERENCES public.members(gym_id, id)
    ON DELETE CASCADE NOT VALID;

ALTER TABLE public.member_subscriptions
  DROP CONSTRAINT member_subscriptions_plan_id_fkey,
  ADD CONSTRAINT member_subscriptions_plan_id_fkey
    FOREIGN KEY (gym_id, plan_id) REFERENCES public.membership_plans(gym_id, id)
    ON DELETE RESTRICT NOT VALID;

ALTER TABLE public.invoices
  DROP CONSTRAINT invoices_branch_id_fkey,
  ADD CONSTRAINT invoices_branch_id_fkey
    FOREIGN KEY (gym_id, branch_id) REFERENCES public.branches(gym_id, id)
    ON DELETE RESTRICT NOT VALID;

ALTER TABLE public.invoices
  DROP CONSTRAINT invoices_member_id_fkey,
  ADD CONSTRAINT invoices_member_id_fkey
    FOREIGN KEY (gym_id, member_id) REFERENCES public.members(gym_id, id)
    ON DELETE SET NULL (member_id) NOT VALID;

ALTER TABLE public.invoices
  DROP CONSTRAINT invoices_subscription_id_fkey,
  ADD CONSTRAINT invoices_subscription_id_fkey
    FOREIGN KEY (gym_id, branch_id, subscription_id) REFERENCES public.member_subscriptions(gym_id, branch_id, id)
    ON DELETE SET NULL (subscription_id) NOT VALID;

ALTER TABLE public.payments
  DROP CONSTRAINT payments_branch_id_fkey,
  ADD CONSTRAINT payments_branch_id_fkey
    FOREIGN KEY (gym_id, branch_id) REFERENCES public.branches(gym_id, id)
    ON DELETE RESTRICT NOT VALID;

ALTER TABLE public.payments
  DROP CONSTRAINT payments_invoice_id_fkey,
  ADD CONSTRAINT payments_invoice_id_fkey
    FOREIGN KEY (gym_id, branch_id, invoice_id) REFERENCES public.invoices(gym_id, branch_id, id)
    ON DELETE CASCADE NOT VALID;

ALTER TABLE public.attendance_logs
  DROP CONSTRAINT attendance_logs_branch_id_fkey,
  ADD CONSTRAINT attendance_logs_branch_id_fkey
    FOREIGN KEY (gym_id, branch_id) REFERENCES public.branches(gym_id, id)
    ON DELETE RESTRICT NOT VALID;

ALTER TABLE public.attendance_logs
  DROP CONSTRAINT attendance_logs_member_id_fkey,
  ADD CONSTRAINT attendance_logs_member_id_fkey
    FOREIGN KEY (gym_id, member_id) REFERENCES public.members(gym_id, id)
    ON DELETE CASCADE NOT VALID;

ALTER TABLE public.trainers
  DROP CONSTRAINT trainers_branch_id_fkey,
  ADD CONSTRAINT trainers_branch_id_fkey
    FOREIGN KEY (gym_id, branch_id) REFERENCES public.branches(gym_id, id)
    ON DELETE RESTRICT NOT VALID;

ALTER TABLE public.member_trainer_assignments
  DROP CONSTRAINT member_trainer_assignments_member_id_fkey,
  ADD CONSTRAINT member_trainer_assignments_member_id_fkey
    FOREIGN KEY (gym_id, member_id) REFERENCES public.members(gym_id, id)
    ON DELETE CASCADE NOT VALID;

ALTER TABLE public.member_trainer_assignments
  DROP CONSTRAINT member_trainer_assignments_trainer_id_fkey,
  ADD CONSTRAINT member_trainer_assignments_trainer_id_fkey
    FOREIGN KEY (gym_id, trainer_id) REFERENCES public.trainers(gym_id, id)
    ON DELETE CASCADE NOT VALID;

ALTER TABLE public.trainer_sessions
  DROP CONSTRAINT trainer_sessions_branch_id_fkey,
  ADD CONSTRAINT trainer_sessions_branch_id_fkey
    FOREIGN KEY (gym_id, branch_id) REFERENCES public.branches(gym_id, id)
    ON DELETE RESTRICT NOT VALID;

ALTER TABLE public.trainer_sessions
  DROP CONSTRAINT trainer_sessions_trainer_id_fkey,
  ADD CONSTRAINT trainer_sessions_trainer_id_fkey
    FOREIGN KEY (gym_id, branch_id, trainer_id) REFERENCES public.trainers(gym_id, branch_id, id)
    ON DELETE CASCADE NOT VALID;

ALTER TABLE public.trainer_sessions
  DROP CONSTRAINT trainer_sessions_member_id_fkey,
  ADD CONSTRAINT trainer_sessions_member_id_fkey
    FOREIGN KEY (gym_id, member_id) REFERENCES public.members(gym_id, id)
    ON DELETE CASCADE NOT VALID;

ALTER TABLE public.member_fitness_assignments
  DROP CONSTRAINT member_fitness_assignments_member_id_fkey,
  ADD CONSTRAINT member_fitness_assignments_member_id_fkey
    FOREIGN KEY (gym_id, member_id) REFERENCES public.members(gym_id, id)
    ON DELETE CASCADE NOT VALID;

ALTER TABLE public.member_fitness_assignments
  DROP CONSTRAINT member_fitness_assignments_workout_plan_id_fkey,
  ADD CONSTRAINT member_fitness_assignments_workout_plan_id_fkey
    FOREIGN KEY (gym_id, workout_plan_id) REFERENCES public.workout_plans(gym_id, id)
    ON DELETE SET NULL (workout_plan_id) NOT VALID;

ALTER TABLE public.member_fitness_assignments
  DROP CONSTRAINT member_fitness_assignments_diet_plan_id_fkey,
  ADD CONSTRAINT member_fitness_assignments_diet_plan_id_fkey
    FOREIGN KEY (gym_id, diet_plan_id) REFERENCES public.diet_plans(gym_id, id)
    ON DELETE SET NULL (diet_plan_id) NOT VALID;

ALTER TABLE public.member_progress_logs
  DROP CONSTRAINT member_progress_logs_member_id_fkey,
  ADD CONSTRAINT member_progress_logs_member_id_fkey
    FOREIGN KEY (gym_id, member_id) REFERENCES public.members(gym_id, id)
    ON DELETE CASCADE NOT VALID;

ALTER TABLE public.enquiries
  DROP CONSTRAINT enquiries_branch_id_fkey,
  ADD CONSTRAINT enquiries_branch_id_fkey
    FOREIGN KEY (gym_id, branch_id) REFERENCES public.branches(gym_id, id)
    ON DELETE RESTRICT NOT VALID;

ALTER TABLE public.enquiries
  DROP CONSTRAINT enquiries_converted_member_id_fkey,
  ADD CONSTRAINT enquiries_converted_member_id_fkey
    FOREIGN KEY (gym_id, converted_member_id) REFERENCES public.members(gym_id, id)
    ON DELETE SET NULL (converted_member_id) NOT VALID;

ALTER TABLE public.products
  DROP CONSTRAINT products_branch_id_fkey,
  ADD CONSTRAINT products_branch_id_fkey
    FOREIGN KEY (gym_id, branch_id) REFERENCES public.branches(gym_id, id)
    ON DELETE RESTRICT NOT VALID;

ALTER TABLE public.stock_movements
  DROP CONSTRAINT stock_movements_branch_id_fkey,
  ADD CONSTRAINT stock_movements_branch_id_fkey
    FOREIGN KEY (gym_id, branch_id) REFERENCES public.branches(gym_id, id)
    ON DELETE RESTRICT NOT VALID;

ALTER TABLE public.stock_movements
  DROP CONSTRAINT stock_movements_product_id_fkey,
  ADD CONSTRAINT stock_movements_product_id_fkey
    FOREIGN KEY (gym_id, branch_id, product_id) REFERENCES public.products(gym_id, branch_id, id)
    ON DELETE CASCADE NOT VALID;

ALTER TABLE public.stock_movements
  DROP CONSTRAINT stock_movements_reference_invoice_id_fkey,
  ADD CONSTRAINT stock_movements_reference_invoice_id_fkey
    FOREIGN KEY (gym_id, branch_id, reference_invoice_id) REFERENCES public.invoices(gym_id, branch_id, id)
    ON DELETE SET NULL (reference_invoice_id) NOT VALID;

ALTER TABLE public.expenses
  DROP CONSTRAINT expenses_branch_id_fkey,
  ADD CONSTRAINT expenses_branch_id_fkey
    FOREIGN KEY (gym_id, branch_id) REFERENCES public.branches(gym_id, id)
    ON DELETE RESTRICT NOT VALID;
