-- 1. Attendance portal access allowlist
CREATE TABLE IF NOT EXISTS public.attendance_staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  label text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_staff TO authenticated;
GRANT ALL ON public.attendance_staff TO service_role;

ALTER TABLE public.attendance_staff ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage attendance staff"
  ON public.attendance_staff FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE UNIQUE INDEX IF NOT EXISTS uq_attendance_staff_email
  ON public.attendance_staff (lower(email));

-- 2. Per-member attendance
ALTER TABLE public.attendance_records ADD COLUMN IF NOT EXISTS member_id text;

CREATE UNIQUE INDEX IF NOT EXISTS uq_attendance_records_member_id
  ON public.attendance_records (member_id) WHERE member_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_attendance_records_team_id
  ON public.attendance_records (team_id);

CREATE INDEX IF NOT EXISTS idx_member_credentials_member_id
  ON public.member_credentials (member_id);

CREATE INDEX IF NOT EXISTS idx_member_credentials_team_id
  ON public.member_credentials (team_id);

-- 3. Access check used by the attendance login page
CREATE OR REPLACE FUNCTION public.is_attendance_staff(_email text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.attendance_staff
    WHERE lower(email) = lower(trim(_email))
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_attendance_staff(text) TO anon, authenticated;

-- 4. Resolve a scanned participant code
CREATE OR REPLACE FUNCTION public.attendance_lookup_member(_member_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  m public.member_credentials%ROWTYPE;
  t public.teams%ROWTYPE;
  existing public.attendance_records%ROWTYPE;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
  END IF;

  SELECT * INTO m FROM public.member_credentials
    WHERE upper(member_id) = upper(trim(_member_id)) LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unknown participant code');
  END IF;

  SELECT * INTO t FROM public.teams WHERE team_id = m.team_id;
  SELECT * INTO existing FROM public.attendance_records
    WHERE member_id = m.member_id LIMIT 1;

  RETURN jsonb_build_object(
    'success', true,
    'member_id', m.member_id,
    'member_name', m.member_name,
    'member_email', m.member_email,
    'team_id', m.team_id,
    'team_name', COALESCE(t.team_name, m.team_id),
    'already_marked', existing.id IS NOT NULL,
    'already_present', COALESCE(existing.is_present, false),
    'marked_at', existing.marked_at
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.attendance_lookup_member(text) TO authenticated;

-- 5. Mark a single participant present/absent
CREATE OR REPLACE FUNCTION public.mark_member_attendance(_member_id text, _is_present boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  m public.member_credentials%ROWTYPE;
  s public.attendance_sessions%ROWTYPE;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
  END IF;

  SELECT * INTO m FROM public.member_credentials
    WHERE upper(member_id) = upper(trim(_member_id)) LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unknown participant code');
  END IF;

  SELECT * INTO s FROM public.attendance_sessions WHERE team_id = m.team_id FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.attendance_sessions (team_id, scan_count, last_scanned_at)
    VALUES (m.team_id, 1, now())
    RETURNING * INTO s;
  ELSE
    UPDATE public.attendance_sessions
      SET scan_count = scan_count + 1, last_scanned_at = now()
      WHERE id = s.id RETURNING * INTO s;
  END IF;

  INSERT INTO public.attendance_records (session_id, team_id, member_id, member_name, is_present, marked_at)
  VALUES (s.id, m.team_id, m.member_id, m.member_name, _is_present, now())
  ON CONFLICT (member_id) WHERE member_id IS NOT NULL
  DO UPDATE SET is_present = EXCLUDED.is_present, marked_at = now(), session_id = EXCLUDED.session_id;

  RETURN jsonb_build_object('success', true, 'member_name', m.member_name, 'team_id', m.team_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_member_attendance(text, boolean) TO authenticated;