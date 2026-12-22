-- 1. Unique team ids
CREATE UNIQUE INDEX IF NOT EXISTS teams_team_id_key ON public.teams (team_id);

-- 2. Race-free team id generation
CREATE SEQUENCE IF NOT EXISTS public.team_serial_seq;
SELECT setval('public.team_serial_seq', GREATEST((SELECT count(*) FROM public.teams), 1), true);

CREATE OR REPLACE FUNCTION public.next_team_id(p_team_name text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  clean text;
  first_ch text;
  last_ch text;
  serial_no bigint;
  candidate text;
BEGIN
  clean := regexp_replace(upper(coalesce(p_team_name, '')), '[^A-Z]', '', 'g');
  first_ch := COALESCE(NULLIF(substr(clean, 1, 1), ''), 'X');
  last_ch := COALESCE(NULLIF(substr(clean, length(clean), 1), ''), 'X');
  LOOP
    serial_no := nextval('public.team_serial_seq');
    candidate := 'AARAMBH' || first_ch || last_ch || lpad(serial_no::text, 3, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.teams WHERE team_id = candidate);
  END LOOP;
  RETURN candidate;
END;
$$;

GRANT EXECUTE ON FUNCTION public.next_team_id(text) TO anon, authenticated, service_role;

-- 3. Secure PPT/PDF submission (teams are not authenticated users)
CREATE OR REPLACE FUNCTION public.submit_team_presentation(
  p_team_id text,
  p_passcode text,
  p_url text,
  p_file_name text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t public.teams%ROWTYPE;
  details jsonb;
  entry jsonb;
BEGIN
  SELECT * INTO t FROM public.teams
   WHERE team_id = upper(trim(p_team_id)) AND passcode = trim(p_passcode)
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid Team ID or Password');
  END IF;

  IF p_url IS NULL OR length(trim(p_url)) = 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Missing file url');
  END IF;

  details := COALESCE(t.member_details, '[]'::jsonb);
  IF jsonb_typeof(details) <> 'array' OR jsonb_array_length(details) = 0 THEN
    details := jsonb_build_array(jsonb_build_object('name', t.team_leader, 'role', 'leader'));
  END IF;

  entry := jsonb_build_object(
    'url', p_url,
    'name', COALESCE(p_file_name, 'submission'),
    'uploaded_at', to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  );

  details := jsonb_set(
    details,
    '{0,submissions}',
    COALESCE(details->0->'submissions', '[]'::jsonb) || jsonb_build_array(entry),
    true
  );

  UPDATE public.teams SET member_details = details WHERE id = t.id;

  RETURN jsonb_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_team_presentation(text, text, text, text) TO anon, authenticated, service_role;

-- 4. Indexes for high concurrency reads
CREATE INDEX IF NOT EXISTS idx_teams_created_at ON public.teams (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_teams_leader_email ON public.teams (leader_email);
CREATE INDEX IF NOT EXISTS idx_otp_codes_email_expires ON public.otp_codes (email, expires_at DESC);
CREATE INDEX IF NOT EXISTS idx_otp_codes_used ON public.otp_codes (used);
CREATE INDEX IF NOT EXISTS idx_attendance_sessions_team_id ON public.attendance_sessions (team_id);
CREATE INDEX IF NOT EXISTS idx_refreshment_orders_transaction_id ON public.refreshment_orders (transaction_id);
CREATE INDEX IF NOT EXISTS idx_team_finder_posts_email ON public.team_finder_posts (email);
