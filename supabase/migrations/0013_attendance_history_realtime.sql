-- Authorized reads and private invalidations for the existing attendance log.
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
CREATE INDEX attendance_member_recent_cursor
  ON public.attendance_logs (member_id, check_in_at DESC, id DESC);
CREATE INDEX attendance_gym_recent_cursor
  ON public.attendance_logs (gym_id, check_in_at DESC, id DESC);

CREATE POLICY "Members can read their assigned branch"
  ON public.branches FOR SELECT TO authenticated
  USING (public.has_gym_role(gym_id, ARRAY['member']) AND EXISTS (
    SELECT 1 FROM public.members m WHERE m.gym_id = branches.gym_id
      AND m.branch_id = branches.id AND m.user_id = (SELECT auth.uid())
  ));
DO $$
DECLARE v_schema text;
BEGIN
  SELECT n.nspname INTO STRICT v_schema FROM pg_catalog.pg_extension e
  JOIN pg_catalog.pg_namespace n ON n.oid = e.extnamespace WHERE e.extname = 'pg_trgm';
  EXECUTE format('CREATE INDEX attendance_member_name_search ON public.members USING gin (full_name %I.gin_trgm_ops)', v_schema);
  EXECUTE format('CREATE INDEX attendance_member_code_search ON public.members USING gin (member_code %I.gin_trgm_ops)', v_schema);
END;
$$;

CREATE FUNCTION public.list_attendance_visits(
  p_gym uuid, p_branch uuid, p_member uuid, p_from date, p_to date,
  p_search text, p_before_at timestamptz, p_before_id uuid, p_limit integer DEFAULT 30
)
RETURNS TABLE (
  id uuid, check_in_at timestamptz, check_out_at timestamptz, method text,
  member_id uuid, member_name text, member_code text, member_status text,
  photo_path text, member_branch_id uuid, branch_name text
)
LANGUAGE sql STABLE SET search_path = ''
AS $$
  WITH scope AS (
    SELECT g.id, g.timezone,
      CASE WHEN p_search IS NULL OR length(trim(p_search)) < 2 THEN NULL
        ELSE '%' || replace(replace(replace(trim(p_search), chr(92), chr(92)||chr(92)),
          '%', chr(92)||'%'), '_', chr(92)||'_') || '%' END AS pattern
    FROM public.gyms g
    WHERE g.id = p_gym AND p_from <= p_to AND (p_to - p_from) <= 92
      AND length(coalesce(p_search, '')) <= 60
      AND ((p_before_at IS NULL AND p_before_id IS NULL)
        OR (p_before_at IS NOT NULL AND p_before_id IS NOT NULL))
      AND (
        (p_member IS NULL
          AND public.has_gym_role(g.id, ARRAY['gym_owner','branch_manager','staff','trainer'])
          AND (p_branch IS NULL OR public.can_access_branch(g.id, p_branch)))
        OR (p_member IS NOT NULL AND p_search IS NULL
          AND public.has_gym_role(g.id, ARRAY['member'])
          AND EXISTS (SELECT 1 FROM public.members own
            WHERE own.id = p_member AND own.gym_id = g.id AND own.user_id = (SELECT auth.uid())))
      )
  )
  SELECT a.id, a.check_in_at, a.check_out_at, a.method, a.member_id,
    CASE WHEN p_member IS NULL THEN m.full_name END,
    CASE WHEN p_member IS NULL THEN m.member_code END,
    CASE WHEN p_member IS NULL THEN m.status END,
    CASE WHEN p_member IS NULL THEN m.photo_path END,
    CASE WHEN p_member IS NULL THEN m.branch_id END,
    coalesce(b.name, 'Branch')
  FROM scope s
  JOIN public.attendance_logs a ON a.gym_id = s.id
  LEFT JOIN public.members m ON m.id = a.member_id AND m.gym_id = a.gym_id
  LEFT JOIN public.branches b ON b.id = a.branch_id AND b.gym_id = a.gym_id
  WHERE (p_branch IS NULL OR a.branch_id = p_branch)
    AND (p_member IS NULL OR a.member_id = p_member)
    AND a.check_in_at >= (p_from::timestamp AT TIME ZONE s.timezone)
    AND a.check_in_at < ((p_to + 1)::timestamp AT TIME ZONE s.timezone)
    AND (p_before_at IS NULL OR (a.check_in_at, a.id) < (p_before_at, p_before_id))
    AND (s.pattern IS NULL OR m.full_name ILIKE s.pattern OR m.member_code ILIKE s.pattern)
  ORDER BY a.check_in_at DESC, a.id DESC
  LIMIT greatest(1, least(coalesce(p_limit, 30), 51))
$$;

CREATE FUNCTION public.member_attendance_summary(p_gym uuid)
RETURNS TABLE (
  member_id uuid, business_date date, visits_this_month bigint, streak_days bigint, expiry_date date
)
LANGUAGE sql STABLE SET search_path = ''
AS $$
  WITH scope AS (
    SELECT m.id, g.timezone, (now() AT TIME ZONE g.timezone)::date AS today
    FROM public.members m JOIN public.gyms g ON g.id = m.gym_id
    WHERE m.gym_id = p_gym AND m.user_id = (SELECT auth.uid())
      AND public.has_gym_role(p_gym, ARRAY['member'])
  )
  SELECT s.id, s.today,
    (SELECT count(*) FROM public.attendance_logs a
      WHERE a.gym_id = p_gym AND a.member_id = s.id
        AND a.check_in_at >= date_trunc('month', s.today::timestamp) AT TIME ZONE s.timezone
        AND a.check_in_at < ((s.today + 1)::timestamp AT TIME ZONE s.timezone)),
    (SELECT count(*) FROM (
       SELECT d.day, max(d.day) OVER () AS last_day, row_number() OVER (ORDER BY d.day DESC) AS n
       FROM (
         SELECT DISTINCT coalesce(a.business_date, (a.check_in_at AT TIME ZONE s.timezone)::date) AS day
         FROM public.attendance_logs a
         WHERE a.gym_id = p_gym AND a.member_id = s.id
           AND a.check_in_at < ((s.today + 1)::timestamp AT TIME ZONE s.timezone)
       ) d
     ) ordered WHERE ordered.last_day >= s.today - 1 AND ordered.last_day - ordered.day = ordered.n - 1),
    (SELECT max(sub.end_date) FROM public.member_subscriptions sub
      WHERE sub.gym_id = p_gym AND sub.member_id = s.id
        AND sub.status IN ('active','expired') AND sub.start_date <= s.today)
  FROM scope s
$$;
REVOKE ALL ON FUNCTION public.list_attendance_visits(uuid, uuid, uuid, date, date, text, timestamptz, uuid, integer),
  public.member_attendance_summary(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_attendance_visits(uuid, uuid, uuid, date, date, text, timestamptz, uuid, integer),
  public.member_attendance_summary(uuid) TO authenticated;

-- Rotate a gym's topic version when its access changes. Stale sockets stay
-- on the previous version, even while Realtime's join authorization is cached.
CREATE TABLE public.attendance_topic_versions (
  gym_id uuid PRIMARY KEY REFERENCES public.gyms(id) ON DELETE CASCADE,
  version bigint NOT NULL DEFAULT 0
);
ALTER TABLE public.attendance_topic_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_topic_versions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.attendance_topic_versions FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.attendance_live_topic(p_gym uuid, p_branch uuid DEFAULT NULL)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_branch IS NULL AND public.has_gym_role(p_gym, ARRAY['gym_owner'])
      THEN 'attendance:gym:' || p_gym::text || ':' || coalesce(v.version, 0)::text
    WHEN p_branch IS NOT NULL
      AND public.has_gym_role(p_gym, ARRAY['gym_owner','branch_manager','staff','trainer'])
      AND public.can_access_branch(p_gym, p_branch)
      THEN 'attendance:branch:' || p_gym::text || ':' || p_branch::text || ':' || coalesce(v.version, 0)::text
  END
  FROM (SELECT p_gym AS id) g LEFT JOIN public.attendance_topic_versions v ON v.gym_id = g.id
$$;
REVOKE ALL ON FUNCTION public.attendance_live_topic(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.attendance_live_topic(uuid, uuid) TO authenticated;

CREATE FUNCTION public.can_receive_attendance(p_topic text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT coalesce(CASE
    WHEN p_topic ~ '^attendance:gym:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}:[0-9]+$'
      THEN p_topic = public.attendance_live_topic(split_part(p_topic, ':', 3)::uuid, NULL)
    WHEN p_topic ~ '^attendance:branch:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}:[0-9]+$'
      THEN p_topic = public.attendance_live_topic(split_part(p_topic, ':', 3)::uuid, split_part(p_topic, ':', 4)::uuid)
  END, false)
$$;
REVOKE ALL ON FUNCTION public.can_receive_attendance(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_receive_attendance(text) TO anon, authenticated;

CREATE POLICY "Authorized attendance Broadcast subscriptions"
  ON realtime.messages FOR SELECT TO authenticated
  USING (extension = 'broadcast' AND public.can_receive_attendance((SELECT realtime.topic())));
CREATE POLICY "Existing policies cannot expand attendance Broadcast access"
  ON realtime.messages AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (coalesce((SELECT realtime.topic()), '') NOT LIKE 'attendance:%'
    OR (extension = 'broadcast' AND public.can_receive_attendance((SELECT realtime.topic()))));
CREATE POLICY "Only the server publishes attendance Broadcasts"
  ON realtime.messages AS RESTRICTIVE FOR INSERT TO anon, authenticated
  WITH CHECK (coalesce((SELECT realtime.topic()), '') NOT LIKE 'attendance:%');

CREATE FUNCTION public.rotate_attendance_gym_topic(p_gym uuid)
RETURNS void LANGUAGE sql SET search_path = ''
AS $$
  INSERT INTO public.attendance_topic_versions AS t (gym_id, version)
  SELECT id, 1 FROM public.gyms WHERE id = p_gym
  ON CONFLICT (gym_id) DO UPDATE SET version = t.version + 1
$$;
REVOKE ALL ON FUNCTION public.rotate_attendance_gym_topic(uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.rotate_attendance_topic_on_access_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF TG_TABLE_NAME = 'gyms' THEN
    PERFORM public.rotate_attendance_gym_topic(NEW.id);
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.rotate_attendance_gym_topic(OLD.gym_id);
  ELSE
    PERFORM public.rotate_attendance_gym_topic(NEW.gym_id);
    IF OLD.gym_id IS DISTINCT FROM NEW.gym_id THEN
      PERFORM public.rotate_attendance_gym_topic(OLD.gym_id);
    END IF;
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.rotate_attendance_topic_on_access_change() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER attendance_rotate_on_role_change AFTER DELETE OR UPDATE OF user_id, gym_id, branch_id, role, status
  ON public.gym_users FOR EACH ROW EXECUTE FUNCTION public.rotate_attendance_topic_on_access_change();
CREATE TRIGGER attendance_rotate_on_branch_change AFTER UPDATE OF gym_id, status
  ON public.branches FOR EACH ROW EXECUTE FUNCTION public.rotate_attendance_topic_on_access_change();
CREATE TRIGGER attendance_rotate_on_gym_status AFTER UPDATE OF status
  ON public.gyms FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION public.rotate_attendance_topic_on_access_change();

CREATE FUNCTION public.notify_attendance_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_version text;
BEGIN
  INSERT INTO public.attendance_topic_versions (gym_id)
  VALUES (NEW.gym_id) ON CONFLICT (gym_id) DO NOTHING;
  SELECT version::text INTO v_version FROM public.attendance_topic_versions
    WHERE gym_id = NEW.gym_id FOR SHARE;
  PERFORM realtime.send('{}'::jsonb, 'changed', 'attendance:gym:' || NEW.gym_id::text || ':' || v_version, true);
  PERFORM realtime.send('{}'::jsonb, 'changed',
    'attendance:branch:' || NEW.gym_id::text || ':' || NEW.branch_id::text || ':' || v_version, true);
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- Presence of a live listener must not determine whether attendance commits.
  RAISE WARNING 'Attendance refresh broadcast failed (SQLSTATE %)', SQLSTATE;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.notify_attendance_change() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER attendance_broadcast_insert AFTER INSERT ON public.attendance_logs
  FOR EACH ROW EXECUTE FUNCTION public.notify_attendance_change();
