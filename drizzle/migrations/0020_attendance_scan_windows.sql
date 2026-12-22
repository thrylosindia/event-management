CREATE TABLE public.attendance_scan_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  display_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_scan_slots_window CHECK (ends_at > starts_at)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_scan_slots TO authenticated;
GRANT ALL ON public.attendance_scan_slots TO service_role;
ALTER TABLE public.attendance_scan_slots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage scan slots" ON public.attendance_scan_slots FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.attendance_slot_scans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_id uuid NOT NULL REFERENCES public.attendance_scan_slots(id) ON DELETE CASCADE,
  member_id text NOT NULL,
  team_id text NOT NULL,
  member_name text NOT NULL,
  scanned_at timestamptz NOT NULL DEFAULT now(),
  scanned_by text,
  room text,
  UNIQUE (slot_id, member_id)
);
CREATE INDEX attendance_slot_scans_team_idx ON public.attendance_slot_scans(team_id);
GRANT SELECT, DELETE ON public.attendance_slot_scans TO authenticated;
GRANT ALL ON public.attendance_slot_scans TO service_role;
ALTER TABLE public.attendance_slot_scans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read slot scans" ON public.attendance_slot_scans FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete slot scans" ON public.attendance_slot_scans FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.mark_member_attendance(_member_id text, _is_present boolean, _room text DEFAULT NULL::text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  m public.member_credentials%ROWTYPE;
  t public.teams%ROWTYPE;
  s public.attendance_sessions%ROWTYPE;
  slot public.attendance_scan_slots%ROWTYPE;
  nxt public.attendance_scan_slots%ROWTYPE;
  prev timestamptz;
  scanner text;
  eff_room text;
  has_slots boolean;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
  END IF;
  SELECT email INTO scanner FROM auth.users WHERE id = auth.uid();
  SELECT room INTO eff_room FROM public.attendance_staff
    WHERE lower(email) = lower(scanner) AND room IS NOT NULL LIMIT 1;
  eff_room := COALESCE(NULLIF(trim(COALESCE(eff_room, '')), ''), NULLIF(trim(COALESCE(_room, '')), ''));

  SELECT * INTO m FROM public.member_credentials WHERE upper(member_id) = upper(trim(_member_id)) LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unknown participant code');
  END IF;
  SELECT * INTO t FROM public.teams WHERE team_id = m.team_id;

  SELECT EXISTS (SELECT 1 FROM public.attendance_scan_slots WHERE active) INTO has_slots;
  IF has_slots THEN
    SELECT * INTO slot FROM public.attendance_scan_slots
      WHERE active AND now() >= starts_at AND now() < ends_at ORDER BY starts_at LIMIT 1;
    IF NOT FOUND THEN
      SELECT * INTO nxt FROM public.attendance_scan_slots WHERE active AND starts_at > now() ORDER BY starts_at LIMIT 1;
      RETURN jsonb_build_object('success', false, 'error',
        'No scan window is open now' || COALESCE('. Next: ' || nxt.label || ' at ' || to_char(nxt.starts_at AT TIME ZONE 'Asia/Kolkata', 'DD Mon HH12:MI AM') || ' IST', ''));
    END IF;
    IF _is_present THEN
      SELECT scanned_at INTO prev FROM public.attendance_slot_scans WHERE slot_id = slot.id AND member_id = m.member_id;
      IF FOUND THEN
        RETURN jsonb_build_object('success', false, 'already', true, 'member_name', m.member_name, 'team_id', m.team_id,
          'error', m.member_name || ' already scanned for ' || slot.label || ' at ' || to_char(prev AT TIME ZONE 'Asia/Kolkata', 'HH12:MI AM'));
      END IF;
      INSERT INTO public.attendance_slot_scans (slot_id, member_id, team_id, member_name, scanned_by, room)
        VALUES (slot.id, m.member_id, m.team_id, m.member_name, scanner, eff_room);
    ELSE
      DELETE FROM public.attendance_slot_scans WHERE slot_id = slot.id AND member_id = m.member_id;
    END IF;
  END IF;

  SELECT * INTO s FROM public.attendance_sessions WHERE team_id = m.team_id FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.attendance_sessions (team_id, scan_count, last_scanned_at) VALUES (m.team_id, 1, now()) RETURNING * INTO s;
  ELSE
    UPDATE public.attendance_sessions SET scan_count = scan_count + 1, last_scanned_at = now() WHERE id = s.id RETURNING * INTO s;
  END IF;

  INSERT INTO public.attendance_records (session_id, team_id, member_id, member_name, is_present, marked_at, scanned_by, room)
  VALUES (s.id, m.team_id, m.member_id, m.member_name, _is_present, now(), scanner, eff_room)
  ON CONFLICT (member_id) WHERE member_id IS NOT NULL
  DO UPDATE SET is_present = EXCLUDED.is_present, marked_at = now(), session_id = EXCLUDED.session_id,
                scanned_by = EXCLUDED.scanned_by, room = COALESCE(EXCLUDED.room, public.attendance_records.room);

  RETURN jsonb_build_object('success', true, 'member_id', m.member_id, 'member_name', m.member_name,
    'team_id', m.team_id, 'team_name', COALESCE(t.team_name, m.team_id), 'is_present', _is_present,
    'room', eff_room, 'scanned_by', scanner, 'marked_at', now(), 'slot', slot.label);
END;
$function$;

CREATE OR REPLACE FUNCTION public.mark_member_attendance(_member_id text, _is_present boolean)
 RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT public.mark_member_attendance(_member_id, _is_present, NULL::text) $$;

CREATE OR REPLACE FUNCTION public.public_event_counts()
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT jsonb_build_object(
  'teams', (SELECT count(*) FROM public.teams),
  'finalists', (SELECT count(*) FROM public.teams WHERE is_finalist IS TRUE),
  'submissions', (SELECT count(DISTINCT team_id) FROM public.team_submissions WHERE status IN ('submitted','completed') AND file_url IS NOT NULL)
) $$;
GRANT EXECUTE ON FUNCTION public.public_event_counts() TO anon, authenticated, service_role;