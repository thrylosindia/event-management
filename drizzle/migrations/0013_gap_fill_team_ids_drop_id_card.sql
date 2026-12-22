CREATE OR REPLACE FUNCTION public.next_team_id(p_team_name text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  clean text;
  first_ch text;
  last_ch text;
  serial_no bigint;
  max_serial int;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('next_team_id'));
  clean := regexp_replace(upper(coalesce(p_team_name, '')), '[^A-Z]', '', 'g');
  first_ch := COALESCE(NULLIF(substr(clean, 1, 1), ''), 'X');
  last_ch := COALESCE(NULLIF(substr(clean, length(clean), 1), ''), 'X');
  SELECT COALESCE(MAX((regexp_match(t.team_id, '(\d+)$'))[1]::int), 0) INTO max_serial FROM public.teams t;
  SELECT COALESCE(MIN(g.n), 1) INTO serial_no
  FROM generate_series(1, GREATEST(max_serial + 1, 1)) AS g(n)
  WHERE NOT EXISTS (SELECT 1 FROM public.teams t WHERE (regexp_match(t.team_id, '(\d+)$'))[1]::int = g.n);
  RETURN 'AARAMBH' || first_ch || last_ch || lpad(serial_no::text, 3, '0');
END;
$function$;

CREATE OR REPLACE FUNCTION public.validate_registration_university() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m jsonb;
BEGIN
 IF jsonb_typeof(NEW.member_details) IS DISTINCT FROM 'array' OR jsonb_array_length(NEW.member_details) < 2 THEN RAISE EXCEPTION 'At least two complete participants are required'; END IF;
 FOR m IN SELECT value FROM jsonb_array_elements(NEW.member_details) LOOP
  IF m->>'university_choice' = 'kr' THEN
   IF coalesce(m->>'roll','') !~ '^26[0-9]{8}$' THEN RAISE EXCEPTION 'KR Mangalam roll number must be 10 digits starting with 26'; END IF;
   IF m->>'university_name' IS DISTINCT FROM 'KR Mangalam University' THEN RAISE EXCEPTION 'Choose KR Mangalam University'; END IF;
  ELSIF m->>'university_choice' = 'other' THEN
   IF length(trim(coalesce(m->>'university_name',''))) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'University name is required'; END IF;
   IF length(trim(coalesce(m->>'roll',''))) = 0 THEN RAISE EXCEPTION 'Roll number is required'; END IF;
  ELSE RAISE EXCEPTION 'Select a university for each participant';
  END IF;
 END LOOP;
 RETURN NEW;
END $$;