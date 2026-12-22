ALTER TABLE public.attendance_rooms ADD COLUMN IF NOT EXISTS capacity integer NOT NULL DEFAULT 8;
ALTER TABLE public.attendance_rooms ADD COLUMN IF NOT EXISTS slot_label text;
ALTER TABLE public.attendance_rooms ADD COLUMN IF NOT EXISTS display_order integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.auto_allocate_rooms(_dry_run boolean DEFAULT true)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r record; t record; plan jsonb := '[]'::jsonb; seats int; placed int := 0; unplaced jsonb := '[]'::jsonb;
  rooms_cur refcursor; cur_room text; cur_left int := 0;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RETURN jsonb_build_object('success', false, 'error', 'Not found'); END IF;
  CREATE TEMP TABLE IF NOT EXISTS _rooms(name text, left_seats int, ord int) ON COMMIT DROP;
  DELETE FROM _rooms;
  INSERT INTO _rooms SELECT name, greatest(capacity,0), row_number() over (order by display_order, name) FROM attendance_rooms WHERE active;
  FOR t IN SELECT team_id, team_name FROM teams WHERE is_finalist ORDER BY team_id LOOP
    SELECT name INTO cur_room FROM _rooms WHERE left_seats > 0 ORDER BY ord LIMIT 1;
    IF cur_room IS NULL THEN unplaced := unplaced || jsonb_build_object('team_id', t.team_id, 'team_name', t.team_name);
    ELSE
      UPDATE _rooms SET left_seats = left_seats - 1 WHERE name = cur_room;
      plan := plan || jsonb_build_object('team_id', t.team_id, 'team_name', t.team_name, 'room', cur_room);
      placed := placed + 1;
    END IF;
    cur_room := NULL;
  END LOOP;
  IF NOT _dry_run THEN
    UPDATE teams SET room_number = NULL WHERE is_finalist AND room_number IS NOT NULL;
    UPDATE teams tm SET room_number = p->>'room' FROM jsonb_array_elements(plan) p WHERE tm.team_id = p->>'team_id';
    INSERT INTO admin_activity_log(actor_email, table_name, operation, row_key, new_data)
    VALUES (auth.jwt()->>'email', 'rooms', 'AUTO_ALLOT', 'finalists', jsonb_build_object('placed', placed, 'unplaced', jsonb_array_length(unplaced)));
  END IF;
  RETURN jsonb_build_object('success', true, 'plan', plan, 'unplaced', unplaced, 'placed', placed);
END $$;
REVOKE EXECUTE ON FUNCTION public.auto_allocate_rooms(boolean) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.auto_allocate_rooms(boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_activity_summary()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RETURN '[]'::jsonb; END IF;
  RETURN coalesce((
    WITH people AS (
      SELECT lower(email) email, portal AS role FROM attendance_staff
      UNION SELECT lower(u.email), 'admin' FROM user_roles r JOIN auth.users u ON u.id = r.user_id WHERE r.role = 'admin'
      UNION SELECT lower(email), 'judge' FROM panel_judges
      UNION SELECT lower(email), 'broadcast:' || role FROM broadcast_staff
      UNION SELECT lower(actor_email), NULL FROM admin_activity_log WHERE actor_email IS NOT NULL
    ), roles AS (
      SELECT email, array_remove(array_agg(DISTINCT role), NULL) roles FROM people WHERE email IS NOT NULL GROUP BY email
    )
    SELECT jsonb_agg(jsonb_build_object('email', ro.email, 'roles', ro.roles,
      'actions', (SELECT count(*) FROM admin_activity_log l WHERE lower(l.actor_email) = ro.email),
      'last_at', (SELECT max(created_at) FROM admin_activity_log l WHERE lower(l.actor_email) = ro.email)) ORDER BY ro.email)
    FROM roles ro), '[]'::jsonb);
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_activity_summary() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.admin_activity_summary() TO authenticated;

CREATE OR REPLACE FUNCTION public.room_slot(_room text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT slot_label FROM attendance_rooms WHERE name = _room AND active LIMIT 1
$$;
GRANT EXECUTE ON FUNCTION public.room_slot(text) TO anon, authenticated;