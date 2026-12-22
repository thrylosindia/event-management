CREATE OR REPLACE FUNCTION public.registration_is_open() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT coalesce((SELECT (value->>'open')::boolean FROM site_settings WHERE key = 'registration'), true)
$$;
GRANT EXECUTE ON FUNCTION public.registration_is_open() TO anon, authenticated;

DROP POLICY IF EXISTS teams_insert ON public.teams;
CREATE POLICY teams_insert ON public.teams FOR INSERT TO anon, authenticated WITH CHECK (
  has_role(auth.uid(), 'admin'::app_role) OR (
    public.registration_is_open()
    AND char_length(trim(team_name)) BETWEEN 1 AND 120
    AND char_length(trim(team_leader)) BETWEEN 1 AND 120
    AND char_length(team_id) BETWEEN 1 AND 40
    AND coalesce(is_winner, false) = false AND coalesce(is_finalist, false) = false
    AND winner_rank IS NULL AND marks IS NULL AND payment_status = 'pending'
    AND receipt_token IS NULL AND receipt_no IS NULL AND result_token IS NULL
    AND certificate_url IS NULL AND room_number IS NULL));

CREATE OR REPLACE FUNCTION public.verify_member_lookup(_member_id text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT CASE WHEN m.member_id IS NULL THEN NULL ELSE jsonb_build_object('member_id', m.member_id, 'member_name', m.member_name, 'team_id', m.team_id,
    'certificate_url', m.certificate_url, 'certificate_issued_at', m.certificate_issued_at) END
  FROM (SELECT * FROM member_credentials WHERE member_id = trim(_member_id) LIMIT 1) m
$$;
GRANT EXECUTE ON FUNCTION public.verify_member_lookup(text) TO anon, authenticated;
DROP POLICY IF EXISTS "Public can view member credentials" ON public.member_credentials;

CREATE OR REPLACE FUNCTION public.telegram_file_known(_id text) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r record; found boolean;
BEGIN
  IF coalesce(length(_id),0) < 10 THEN RETURN false; END IF;
  FOR r IN SELECT c.table_name, c.column_name FROM information_schema.columns c
    JOIN information_schema.tables t ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
    WHERE c.table_schema = 'public' AND c.data_type IN ('text','jsonb')
      AND (c.column_name LIKE '%url%' OR c.column_name LIKE '%file_id%' OR c.column_name IN ('member_details','public_member_details','payload','state','value','metadata'))
  LOOP
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I WHERE strpos(%I::text, $1) > 0)', r.table_name, r.column_name) INTO found USING _id;
    IF found THEN RETURN true; END IF;
  END LOOP;
  RETURN false;
END $$;
REVOKE ALL ON FUNCTION public.telegram_file_known(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.telegram_file_known(text) TO service_role;