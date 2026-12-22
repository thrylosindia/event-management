-- 1) Public member details: include roll + course (non-sensitive)
CREATE OR REPLACE FUNCTION public.sync_public_member_details()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.public_member_details := CASE
    WHEN jsonb_typeof(NEW.member_details) = 'array' THEN COALESCE((
      SELECT jsonb_agg(
        jsonb_strip_nulls(jsonb_build_object(
          'name', elem->>'name',
          'role', elem->>'role',
          'roll', elem->>'roll',
          'course', elem->>'course',
          'photo_url', elem->>'photo_url',
          'avatar_url', elem->>'avatar_url'
        ))
      )
      FROM jsonb_array_elements(NEW.member_details) AS elem
    ), '[]'::jsonb)
    ELSE '[]'::jsonb
  END;
  RETURN NEW;
END;
$function$;

UPDATE public.teams SET member_details = member_details;

-- 2) Backfill with a per-team report
CREATE OR REPLACE FUNCTION public.backfill_result_totals_and_grades()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_updated jsonb := '[]'::jsonb;
  v_skipped jsonb := '[]'::jsonb;
  r record;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
  END IF;

  CREATE TEMP TABLE _bf(team_id text primary key, old_total int, new_total int,
                        old_grade text, new_grade text) ON COMMIT DROP;

  INSERT INTO _bf(team_id, old_total, new_total, old_grade)
  SELECT t.team_id, t.marks,
         (SELECT round(sum(e.marks))::int FROM public.team_evaluations e WHERE e.team_id = t.team_id),
         t.result_grade
  FROM public.teams t;

  UPDATE public.teams t SET marks = b.new_total
    FROM _bf b WHERE t.team_id = b.team_id AND t.marks IS DISTINCT FROM b.new_total;

  WITH ranked AS (
    SELECT t.team_id, percent_rank() OVER (ORDER BY t.marks DESC, t.team_id) AS pct
    FROM public.teams t
    WHERE t.marks IS NOT NULL
      AND EXISTS (SELECT 1 FROM public.team_evaluations e WHERE e.team_id = t.team_id)
  ), graded AS (
    SELECT team_id,
      CASE WHEN pct < 0.10 THEN 'A+' WHEN pct < 0.25 THEN 'A' WHEN pct < 0.50 THEN 'B'
           WHEN pct < 0.75 THEN 'C' WHEN pct < 0.90 THEN 'D' ELSE 'F' END AS grade
    FROM ranked
  )
  UPDATE public.teams t SET result_grade = g.grade
    FROM graded g WHERE t.team_id = g.team_id AND t.result_grade IS DISTINCT FROM g.grade;

  UPDATE public.teams t SET result_grade = NULL
   WHERE NOT EXISTS (SELECT 1 FROM public.team_evaluations e WHERE e.team_id = t.team_id)
     AND t.result_grade IS NOT NULL;

  UPDATE _bf b SET new_grade = t.result_grade FROM public.teams t WHERE t.team_id = b.team_id;

  FOR r IN SELECT b.*, t.team_name FROM _bf b JOIN public.teams t USING (team_id) ORDER BY b.team_id LOOP
    IF r.old_total IS DISTINCT FROM r.new_total OR r.old_grade IS DISTINCT FROM r.new_grade THEN
      v_updated := v_updated || jsonb_build_object(
        'team_id', r.team_id, 'team_name', r.team_name,
        'old_total', r.old_total, 'new_total', r.new_total,
        'old_grade', r.old_grade, 'new_grade', r.new_grade);
    ELSE
      v_skipped := v_skipped || jsonb_build_object(
        'team_id', r.team_id, 'team_name', r.team_name,
        'total', r.new_total, 'grade', r.new_grade,
        'reason', CASE WHEN r.new_total IS NULL THEN 'not evaluated' ELSE 'already in sync' END);
    END IF;
  END LOOP;

  RETURN jsonb_build_object('success', true,
    'updated_count', jsonb_array_length(v_updated),
    'skipped_count', jsonb_array_length(v_skipped),
    'updated', v_updated, 'skipped', v_skipped);
END;
$function$;

-- 3) Dual super-admin confirmed factory reset
CREATE OR REPLACE FUNCTION public.reset_event_data(_otp_a text, _otp_b text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  a text := 'misterutsav@gmail.com';
  b text := 'aarambhathon@gmail.com';
  ok_a boolean;
  ok_b boolean;
  op text;
  n_teams int; n_members int; n_att int; n_subs int;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
  END IF;

  SELECT EXISTS (SELECT 1 FROM public.otp_codes o WHERE lower(o.email) = a
    AND o.otp = trim(coalesce(_otp_a,'')) AND NOT o.used AND o.expires_at > now()) INTO ok_a;
  SELECT EXISTS (SELECT 1 FROM public.otp_codes o WHERE lower(o.email) = b
    AND o.otp = trim(coalesce(_otp_b,'')) AND NOT o.used AND o.expires_at > now()) INTO ok_b;

  IF NOT ok_a OR NOT ok_b THEN
    RETURN jsonb_build_object('success', false, 'error',
      'Both super-admin codes must be valid and unexpired');
  END IF;

  UPDATE public.otp_codes SET used = true
   WHERE (lower(email) = a AND otp = trim(_otp_a)) OR (lower(email) = b AND otp = trim(_otp_b));

  SELECT count(*) INTO n_teams FROM public.teams;
  SELECT count(*) INTO n_members FROM public.member_credentials;
  SELECT count(*) INTO n_att FROM public.attendance_records;
  SELECT count(*) INTO n_subs FROM public.team_submissions;

  DELETE FROM public.attendance_records;
  DELETE FROM public.attendance_sessions;
  DELETE FROM public.team_evaluations;
  DELETE FROM public.presentation_assignments;
  DELETE FROM public.team_submissions;
  DELETE FROM public.member_credentials;
  DELETE FROM public.teams;

  PERFORM setval('public.team_serial_seq', 1, false);

  SELECT email INTO op FROM auth.users WHERE id = auth.uid();

  INSERT INTO public.staff_audit (staff_email, staff_name, action, details)
  VALUES (coalesce(op, 'unknown'), 'super-admin', 'reset_event_data',
    jsonb_build_object('teams', n_teams, 'members', n_members,
      'attendance', n_att, 'submissions', n_subs));

  RETURN jsonb_build_object('success', true, 'teams_removed', n_teams,
    'members_removed', n_members, 'attendance_removed', n_att,
    'submissions_removed', n_subs, 'operator', op);
END;
$function$;