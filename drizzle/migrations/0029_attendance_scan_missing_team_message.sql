DO $do$
DECLARE d text;
BEGIN
  SELECT pg_get_functiondef('public.mark_member_attendance(text,boolean,text)'::regprocedure) INTO d;
  d := replace(d, $a$  SELECT * INTO t FROM public.teams WHERE team_id = m.team_id;
$a$, $b$  SELECT * INTO t FROM public.teams WHERE team_id = m.team_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'member_name', m.member_name, 'team_id', m.team_id,
      'error', m.member_name || ' (' || m.team_id || ') belongs to a team that is no longer registered. Ask a coordinator to check this team.');
  END IF;
$b$);
  IF position('no longer registered' in d) = 0 THEN RAISE EXCEPTION 'patch failed'; END IF;
  EXECUTE d;
END $do$;