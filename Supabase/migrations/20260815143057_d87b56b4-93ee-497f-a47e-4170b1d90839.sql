CREATE TABLE IF NOT EXISTS public.team_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id text NOT NULL,
  file_url text NOT NULL,
  file_name text,
  uploaded_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_submissions TO authenticated;
GRANT ALL ON public.team_submissions TO service_role;

ALTER TABLE public.team_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage submissions" ON public.team_submissions;
CREATE POLICY "Admins manage submissions"
  ON public.team_submissions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE UNIQUE INDEX IF NOT EXISTS uq_team_submissions_team_id ON public.team_submissions (team_id);
CREATE INDEX IF NOT EXISTS idx_team_submissions_uploaded_at ON public.team_submissions (uploaded_at DESC);

INSERT INTO public.team_submissions (team_id, file_url, file_name, uploaded_at)
SELECT DISTINCT ON (t.team_id) t.team_id, s->>'url', COALESCE(s->>'name', 'submission'),
       COALESCE((s->>'uploaded_at')::timestamptz, now())
FROM public.teams t
CROSS JOIN LATERAL jsonb_array_elements(COALESCE(t.member_details->0->'submissions', '[]'::jsonb)) AS s
WHERE s->>'url' IS NOT NULL
ON CONFLICT (team_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.submit_team_presentation(
  p_team_id text, p_passcode text, p_url text, p_file_name text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t public.teams%ROWTYPE;
  inserted_id uuid;
BEGIN
  SELECT * INTO t FROM public.teams
   WHERE team_id = upper(trim(p_team_id)) AND passcode = trim(p_passcode) FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid Team ID or Password');
  END IF;
  IF p_url IS NULL OR length(trim(p_url)) = 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Missing file url');
  END IF;

  INSERT INTO public.team_submissions (team_id, file_url, file_name)
  VALUES (t.team_id, trim(p_url), COALESCE(p_file_name, 'submission'))
  ON CONFLICT (team_id) DO NOTHING
  RETURNING id INTO inserted_id;

  IF inserted_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'already_submitted', true,
      'error', 'This team has already submitted. Only one submission per team is allowed.');
  END IF;

  UPDATE public.teams
     SET member_details = jsonb_set(
       CASE WHEN jsonb_typeof(COALESCE(member_details, '[]'::jsonb)) = 'array'
                 AND jsonb_array_length(COALESCE(member_details, '[]'::jsonb)) > 0
            THEN member_details
            ELSE jsonb_build_array(jsonb_build_object('name', t.team_leader, 'role', 'leader')) END,
       '{0,submissions}',
       jsonb_build_array(jsonb_build_object(
         'url', trim(p_url),
         'name', COALESCE(p_file_name, 'submission'),
         'uploaded_at', to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))),
       true)
   WHERE id = t.id;

  RETURN jsonb_build_object('success', true, 'team_name', t.team_name, 'leader_email', t.leader_email, 'team_leader', t.team_leader);
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_team_presentation(text, text, text, text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.team_submission_status(p_team_id text, p_passcode text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t public.teams%ROWTYPE;
  s public.team_submissions%ROWTYPE;
BEGIN
  SELECT * INTO t FROM public.teams
   WHERE team_id = upper(trim(p_team_id)) AND passcode = trim(p_passcode);
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid Team ID or Password');
  END IF;
  SELECT * INTO s FROM public.team_submissions WHERE team_id = t.team_id;
  RETURN jsonb_build_object('success', true, 'team_id', t.team_id, 'team_name', t.team_name,
    'leader_email', t.leader_email, 'team_leader', t.team_leader,
    'already_submitted', s.id IS NOT NULL, 'submitted_at', s.uploaded_at);
END;
$$;

GRANT EXECUTE ON FUNCTION public.team_submission_status(text, text) TO anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.attendance_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_rooms TO authenticated;
GRANT ALL ON public.attendance_rooms TO service_role;

ALTER TABLE public.attendance_rooms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated read rooms" ON public.attendance_rooms;
CREATE POLICY "Authenticated read rooms"
  ON public.attendance_rooms FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Admins manage rooms" ON public.attendance_rooms;
CREATE POLICY "Admins manage rooms"
  ON public.attendance_rooms FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE UNIQUE INDEX IF NOT EXISTS uq_attendance_rooms_name ON public.attendance_rooms (lower(name));

ALTER TABLE public.attendance_records ADD COLUMN IF NOT EXISTS scanned_by text;
ALTER TABLE public.attendance_records ADD COLUMN IF NOT EXISTS room text;

CREATE INDEX IF NOT EXISTS idx_attendance_records_marked_at ON public.attendance_records (marked_at DESC);

CREATE OR REPLACE FUNCTION public.mark_member_attendance(
  _member_id text, _is_present boolean, _room text DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  m public.member_credentials%ROWTYPE;
  t public.teams%ROWTYPE;
  s public.attendance_sessions%ROWTYPE;
  scanner text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
  END IF;

  SELECT email INTO scanner FROM auth.users WHERE id = auth.uid();

  SELECT * INTO m FROM public.member_credentials
    WHERE upper(member_id) = upper(trim(_member_id)) LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unknown participant code');
  END IF;

  SELECT * INTO t FROM public.teams WHERE team_id = m.team_id;

  SELECT * INTO s FROM public.attendance_sessions WHERE team_id = m.team_id FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.attendance_sessions (team_id, scan_count, last_scanned_at)
    VALUES (m.team_id, 1, now()) RETURNING * INTO s;
  ELSE
    UPDATE public.attendance_sessions
      SET scan_count = scan_count + 1, last_scanned_at = now()
      WHERE id = s.id RETURNING * INTO s;
  END IF;

  INSERT INTO public.attendance_records (session_id, team_id, member_id, member_name, is_present, marked_at, scanned_by, room)
  VALUES (s.id, m.team_id, m.member_id, m.member_name, _is_present, now(), scanner, NULLIF(trim(COALESCE(_room, '')), ''))
  ON CONFLICT (member_id) WHERE member_id IS NOT NULL
  DO UPDATE SET is_present = EXCLUDED.is_present, marked_at = now(), session_id = EXCLUDED.session_id,
                scanned_by = EXCLUDED.scanned_by,
                room = COALESCE(EXCLUDED.room, public.attendance_records.room);

  RETURN jsonb_build_object('success', true, 'member_id', m.member_id, 'member_name', m.member_name,
    'team_id', m.team_id, 'team_name', COALESCE(t.team_name, m.team_id), 'is_present', _is_present,
    'room', NULLIF(trim(COALESCE(_room, '')), ''), 'scanned_by', scanner, 'marked_at', now());
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_member_attendance(text, boolean, text) TO authenticated;