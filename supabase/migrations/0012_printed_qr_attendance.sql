-- Printed branch QR attendance. Reconcile duplicate branch codes and linked users before rollout.
ALTER TABLE public.gyms ADD COLUMN business_code text
  DEFAULT ('GF-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 16)));
ALTER TABLE public.gyms ALTER COLUMN business_code SET NOT NULL;
ALTER TABLE public.gyms ADD CONSTRAINT gyms_business_code_unique UNIQUE (business_code);

ALTER TABLE public.branches ALTER COLUMN code
  SET DEFAULT ('BR-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 16)));
UPDATE public.branches SET code = DEFAULT WHERE code IS NULL OR trim(code) = '';
ALTER TABLE public.branches ALTER COLUMN code SET NOT NULL;
CREATE UNIQUE INDEX branches_normalized_code_unique ON public.branches (upper(trim(code)));
CREATE UNIQUE INDEX members_one_linked_user_per_gym ON public.members(gym_id, user_id) WHERE user_id IS NOT NULL;

CREATE TABLE public.attendance_branch_qrs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL,
  branch_id uuid NOT NULL,
  handle text NOT NULL UNIQUE DEFAULT ('gfa1_' || replace(gen_random_uuid()::text, '-', '')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  revoked_at timestamptz,
  FOREIGN KEY (gym_id, branch_id) REFERENCES public.branches(gym_id, id)
);
CREATE UNIQUE INDEX attendance_branch_one_active_qr ON public.attendance_branch_qrs(branch_id) WHERE revoked_at IS NULL;

ALTER TABLE public.attendance_logs ADD COLUMN source text
  CHECK (source IN ('printed_qr', 'front_desk', 'member_pass', 'rfid'));
ALTER TABLE public.attendance_logs ADD COLUMN business_date date;
ALTER TABLE public.attendance_logs ADD COLUMN branch_qr_id uuid REFERENCES public.attendance_branch_qrs(id);
CREATE INDEX attendance_branch_recent ON public.attendance_logs (gym_id, branch_id, check_in_at DESC, id DESC);

CREATE TABLE public.attendance_requests (
  actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  request_id uuid NOT NULL,
  context jsonb NOT NULL,
  receipt jsonb,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (actor_id, request_id)
);
CREATE INDEX attendance_requests_created ON public.attendance_requests(created_at);
CREATE TABLE public.attendance_actor_rate (
  actor_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  window_start timestamptz NOT NULL,
  requests integer NOT NULL
);
ALTER TABLE public.attendance_branch_qrs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_branch_qrs FORCE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_requests FORCE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_actor_rate ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_actor_rate FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.attendance_branch_qrs, public.attendance_requests, public.attendance_actor_rate
  FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.attendance_logs FROM PUBLIC, anon, authenticated;
DROP POLICY "Staff can record attendance in accessible branches" ON public.attendance_logs;
DROP POLICY "Attendance member must match check-in branch" ON public.attendance_logs;

CREATE FUNCTION public.manage_attendance_branch_qr(p_gym_id uuid, p_branch_id uuid, p_operation text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_branch public.branches%ROWTYPE;
  v_gym public.gyms%ROWTYPE;
  v_qr public.attendance_branch_qrs%ROWTYPE;
BEGIN
  IF v_actor IS NULL OR p_operation IS NULL OR p_operation NOT IN ('read', 'enable', 'replace', 'revoke')
    OR NOT public.has_gym_role(p_gym_id, ARRAY['gym_owner','branch_manager'])
    OR NOT public.can_access_branch(p_gym_id, p_branch_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Branch QR unavailable.';
  END IF;

  SELECT * INTO v_gym FROM public.gyms WHERE id = p_gym_id AND status IN ('active','trial') FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Branch QR unavailable.'; END IF;

  IF p_operation = 'read' THEN
    SELECT * INTO v_branch FROM public.branches WHERE gym_id = p_gym_id AND id = p_branch_id AND status = 'active';
  ELSE
    SELECT * INTO v_branch FROM public.branches WHERE gym_id = p_gym_id AND id = p_branch_id AND status = 'active' FOR UPDATE;
  END IF;
  IF NOT FOUND OR NOT public.has_gym_role(p_gym_id, ARRAY['gym_owner','branch_manager'])
    OR NOT public.can_access_branch(p_gym_id, p_branch_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Branch QR unavailable.';
  END IF;

  SELECT * INTO v_qr FROM public.attendance_branch_qrs WHERE branch_id = p_branch_id AND revoked_at IS NULL;
  IF p_operation IN ('replace','revoke') AND v_qr.id IS NOT NULL THEN
    UPDATE public.attendance_branch_qrs SET revoked_at = clock_timestamp() WHERE id = v_qr.id;
    INSERT INTO public.audit_logs (gym_id, actor_id, action, entity_type, entity_id, metadata)
    VALUES (p_gym_id, v_actor, 'attendance.qr_revoked', 'branch', p_branch_id::text,
      jsonb_build_object('qrId', v_qr.id));
    v_qr := NULL;
  END IF;

  IF p_operation IN ('enable','replace') AND v_qr.id IS NULL THEN
    INSERT INTO public.attendance_branch_qrs (gym_id, branch_id) VALUES (p_gym_id, p_branch_id)
    RETURNING * INTO v_qr;
    INSERT INTO public.audit_logs (gym_id, actor_id, action, entity_type, entity_id, metadata)
    VALUES (p_gym_id, v_actor, 'attendance.qr_issued', 'branch', p_branch_id::text,
      jsonb_build_object('qrId', v_qr.id));
  END IF;
  RETURN jsonb_build_object('handle', v_qr.handle, 'gymName', v_gym.name, 'businessCode', v_gym.business_code,
    'branchName', v_branch.name, 'branchCode', v_branch.code);
END;
$$;
REVOKE ALL ON FUNCTION public.manage_attendance_branch_qr(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.manage_attendance_branch_qr(uuid, uuid, text) TO authenticated;

-- Called only by the server after verifying Supabase identity. The database
-- resolves member scans itself and rechecks staff scope for desk submissions.
CREATE FUNCTION public.commit_attendance(
  p_actor_id uuid, p_request_id uuid, p_source text, p_handle text DEFAULT NULL,
  p_gym_id uuid DEFAULT NULL, p_member_id uuid DEFAULT NULL, p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_gym_id uuid;
  v_branch_id uuid;
  v_member_id uuid;
  v_qr public.attendance_branch_qrs%ROWTYPE;
  v_member public.members%ROWTYPE;
  v_branch public.branches%ROWTYPE;
  v_gym public.gyms%ROWTYPE;
  v_membership public.gym_users%ROWTYPE;
  v_request public.attendance_requests%ROWTYPE;
  v_previous public.attendance_logs%ROWTYPE;
  v_log public.attendance_logs%ROWTYPE;
  v_context jsonb;
  v_result jsonb;
  v_time timestamptz;
  v_today date;
  v_limit integer;
  v_rejected jsonb := jsonb_build_object('status', 'unavailable');
BEGIN
  IF p_actor_id IS NULL OR p_request_id IS NULL OR p_source IS NULL
    OR p_source NOT IN ('printed_qr','front_desk','member_pass','rfid') THEN
    RETURN v_rejected;
  END IF;

  IF p_source = 'printed_qr' THEN
    SELECT * INTO v_qr FROM public.attendance_branch_qrs WHERE handle = p_handle;
    IF NOT FOUND THEN
      -- Count invalid handles too without writing a receipt for an unknown branch.
      v_gym_id := NULL;
    ELSE
      v_gym_id := v_qr.gym_id;
      v_branch_id := v_qr.branch_id;
      SELECT id INTO v_member_id FROM public.members WHERE gym_id = v_gym_id AND user_id = p_actor_id;
    END IF;
  ELSE
    IF p_source = 'front_desk' AND (p_reason IS NULL OR char_length(trim(p_reason)) NOT BETWEEN 3 AND 250) THEN
      RETURN jsonb_build_object('status', 'reason_required');
    END IF;
    v_gym_id := p_gym_id;
    v_member_id := p_member_id;
    SELECT branch_id INTO v_branch_id FROM public.members WHERE gym_id = v_gym_id AND id = v_member_id;
  END IF;

  -- The persisted counter is shared by every API instance. One row per
  -- actor is reused across windows. A committed receipt does not consume a slot.
  SELECT * INTO v_request FROM public.attendance_requests
    WHERE actor_id = p_actor_id AND request_id = p_request_id;
  IF NOT FOUND THEN
    INSERT INTO public.attendance_actor_rate AS a (actor_id, window_start, requests)
    VALUES (p_actor_id, date_trunc('minute', clock_timestamp()), 1)
    ON CONFLICT (actor_id) DO UPDATE SET
      requests = CASE WHEN a.window_start < excluded.window_start THEN 1 ELSE a.requests + 1 END,
      window_start = greatest(a.window_start, excluded.window_start)
    WHERE a.window_start < excluded.window_start OR a.requests < 30
    RETURNING requests INTO v_limit;
    IF v_limit IS NULL THEN RETURN jsonb_build_object('status', 'rate_limited'); END IF;
  END IF;

  SELECT * INTO v_gym FROM public.gyms WHERE id = v_gym_id AND status IN ('active','trial') FOR SHARE;
  IF NOT FOUND THEN RETURN v_rejected; END IF;
  SELECT * INTO v_branch FROM public.branches
    WHERE id = v_branch_id AND gym_id = v_gym_id AND status = 'active' FOR SHARE;
  IF NOT FOUND THEN RETURN v_rejected; END IF;
  SELECT * INTO v_membership FROM public.gym_users
    WHERE gym_id = v_gym_id AND user_id = p_actor_id AND status = 'active' FOR SHARE;
  IF NOT FOUND THEN RETURN v_rejected; END IF;

  IF p_source = 'printed_qr' THEN
    IF v_membership.role <> 'member'
      OR (v_membership.branch_id IS NOT NULL AND v_membership.branch_id <> v_branch_id) THEN
      RETURN v_rejected;
    END IF;
    SELECT * INTO v_qr FROM public.attendance_branch_qrs
      WHERE handle = p_handle AND gym_id = v_gym_id AND branch_id = v_branch_id FOR SHARE;
    IF NOT FOUND THEN RETURN v_rejected; END IF;
  ELSIF v_membership.role NOT IN ('gym_owner','branch_manager','staff','trainer')
    OR (v_membership.role <> 'gym_owner' AND v_membership.branch_id IS DISTINCT FROM v_branch_id) THEN
    RETURN v_rejected;
  END IF;

  -- The member row serializes all check-in methods, regardless of request ID.
  SELECT * INTO v_member FROM public.members
    WHERE gym_id = v_gym_id AND branch_id = v_branch_id AND id = v_member_id FOR UPDATE;
  IF NOT FOUND OR (p_source = 'printed_qr' AND v_member.user_id IS DISTINCT FROM p_actor_id) THEN
    RETURN v_rejected;
  END IF;

  v_context := jsonb_build_object('gym', v_gym_id, 'member', v_member.id, 'branch', v_branch_id,
    'source', p_source, 'qr', v_qr.id, 'reason', CASE WHEN p_source = 'front_desk' THEN trim(p_reason) END);
  INSERT INTO public.attendance_requests (actor_id, request_id, context)
    VALUES (p_actor_id, p_request_id, v_context) ON CONFLICT DO NOTHING;
  SELECT * INTO v_request FROM public.attendance_requests
    WHERE actor_id = p_actor_id AND request_id = p_request_id FOR UPDATE;
  IF v_request.context IS DISTINCT FROM v_context THEN
    RETURN jsonb_build_object('status', 'request_conflict');
  END IF;
  IF v_request.receipt IS NOT NULL THEN RETURN v_request.receipt; END IF;

  IF p_source = 'printed_qr' AND v_qr.revoked_at IS NOT NULL THEN
    v_result := jsonb_build_object('status', 'qr_inactive');
  ELSE
    v_time := clock_timestamp();
    v_today := (v_time AT TIME ZONE v_gym.timezone)::date;
    PERFORM 1 FROM public.member_subscriptions s
      WHERE s.gym_id = v_gym_id AND s.member_id = v_member.id AND s.branch_id = v_branch_id
        AND s.status = 'active' AND v_today BETWEEN s.start_date AND s.end_date
      ORDER BY s.end_date DESC LIMIT 1 FOR SHARE;

    IF NOT FOUND OR v_member.status NOT IN ('active','expiring') THEN
      v_result := jsonb_build_object('status', 'ineligible');
    ELSE
      -- No day boundary is used for cooldown. Historical rows participate.
      SELECT * INTO v_previous FROM public.attendance_logs
        WHERE member_id = v_member.id AND gym_id = v_gym_id
          AND check_in_at > v_time - interval '15 minutes'
          AND check_in_at <= v_time
        ORDER BY check_in_at DESC LIMIT 1;
      IF FOUND THEN
        v_result := jsonb_build_object('status', 'already_checked_in',
          'attendanceId', v_previous.id, 'checkInAt', v_previous.check_in_at);
      ELSE
        INSERT INTO public.attendance_logs (gym_id, branch_id, member_id, source, method,
          branch_qr_id, recorded_by, check_in_at, business_date)
        VALUES (v_gym_id, v_branch_id, v_member.id, p_source,
          CASE p_source WHEN 'front_desk' THEN 'manual' WHEN 'rfid' THEN 'rfid' ELSE 'qr' END,
          v_qr.id, p_actor_id, v_time, v_today) RETURNING * INTO v_log;
        IF p_source = 'front_desk' THEN
          INSERT INTO public.audit_logs (gym_id, actor_id, action, entity_type, entity_id, metadata)
          VALUES (v_gym_id, p_actor_id, 'attendance.manual_recorded', 'attendance', v_log.id::text,
            jsonb_build_object('memberId', v_member.id, 'branchId', v_branch_id, 'reason', trim(p_reason)));
        END IF;
        v_result := jsonb_build_object('status', 'recorded', 'attendanceId', v_log.id,
          'checkInAt', v_log.check_in_at, 'branchName', v_branch.name);
      END IF;
    END IF;
  END IF;

  UPDATE public.attendance_requests SET receipt = v_result
    WHERE actor_id = p_actor_id AND request_id = p_request_id;
  RETURN v_result;
END;
$$;
REVOKE ALL ON FUNCTION public.commit_attendance(uuid, uuid, text, text, uuid, uuid, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.commit_attendance(uuid, uuid, text, text, uuid, uuid, text) TO service_role;

-- Today's visits from the gym's local midnight to its next local midnight.
CREATE FUNCTION public.count_attendance_today(p_gym_id uuid, p_branch_id uuid DEFAULT NULL)
RETURNS bigint
LANGUAGE sql STABLE SET search_path = ''
AS $$
  SELECT count(*) FROM public.attendance_logs a
  JOIN public.gyms g ON g.id = a.gym_id
  WHERE a.gym_id = p_gym_id AND (p_branch_id IS NULL OR a.branch_id = p_branch_id)
    AND a.check_in_at >= date_trunc('day', now() AT TIME ZONE g.timezone) AT TIME ZONE g.timezone
    AND a.check_in_at < (date_trunc('day', now() AT TIME ZONE g.timezone) + interval '1 day') AT TIME ZONE g.timezone
$$;
REVOKE ALL ON FUNCTION public.count_attendance_today(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.count_attendance_today(uuid, uuid) TO authenticated;
