-- 1. Missing grants (tables were unreachable via the API)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_submissions TO authenticated;
GRANT ALL ON public.team_submissions TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_rooms TO authenticated;
GRANT ALL ON public.attendance_rooms TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_staff TO authenticated;
GRANT ALL ON public.attendance_staff TO service_role;

-- 2. Per-admin room assignment
ALTER TABLE public.attendance_staff ADD COLUMN IF NOT EXISTS room text;

-- 3. Scans take the room from the scanning admin's assignment
CREATE OR REPLACE FUNCTION public.mark_member_attendance(_member_id text, _is_present boolean, _room text DEFAULT NULL::text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  m public.member_credentials%ROWTYPE;
  t public.teams%ROWTYPE;
  s public.attendance_sessions%ROWTYPE;
  scanner text;
  eff_room text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
  END IF;

  SELECT email INTO scanner FROM auth.users WHERE id = auth.uid();

  SELECT room INTO eff_room FROM public.attendance_staff
    WHERE lower(email) = lower(scanner) AND room IS NOT NULL LIMIT 1;
  eff_room := COALESCE(NULLIF(trim(COALESCE(eff_room, '')), ''), NULLIF(trim(COALESCE(_room, '')), ''));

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
  VALUES (s.id, m.team_id, m.member_id, m.member_name, _is_present, now(), scanner, eff_room)
  ON CONFLICT (member_id) WHERE member_id IS NOT NULL
  DO UPDATE SET is_present = EXCLUDED.is_present, marked_at = now(), session_id = EXCLUDED.session_id,
                scanned_by = EXCLUDED.scanned_by,
                room = COALESCE(EXCLUDED.room, public.attendance_records.room);

  RETURN jsonb_build_object('success', true, 'member_id', m.member_id, 'member_name', m.member_name,
    'team_id', m.team_id, 'team_name', COALESCE(t.team_name, m.team_id), 'is_present', _is_present,
    'room', eff_room, 'scanned_by', scanner, 'marked_at', now());
END;
$function$;

-- 4. Presentation evaluation
CREATE TABLE IF NOT EXISTS public.evaluation_criteria (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  max_marks integer NOT NULL DEFAULT 10,
  display_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.evaluation_criteria TO authenticated;
GRANT ALL ON public.evaluation_criteria TO service_role;
ALTER TABLE public.evaluation_criteria ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Portal admins manage criteria" ON public.evaluation_criteria FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER trg_evaluation_criteria_updated_at BEFORE UPDATE ON public.evaluation_criteria
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.presentation_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id text NOT NULL REFERENCES public.teams(team_id) ON DELETE CASCADE,
  manager_email text NOT NULL,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (team_id)
);
CREATE INDEX IF NOT EXISTS idx_pres_assign_manager ON public.presentation_assignments (lower(manager_email));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.presentation_assignments TO authenticated;
GRANT ALL ON public.presentation_assignments TO service_role;
ALTER TABLE public.presentation_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Portal admins manage assignments" ON public.presentation_assignments FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE IF NOT EXISTS public.team_evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id text NOT NULL REFERENCES public.teams(team_id) ON DELETE CASCADE,
  criterion_id uuid NOT NULL REFERENCES public.evaluation_criteria(id) ON DELETE CASCADE,
  marks numeric NOT NULL DEFAULT 0,
  remarks text,
  evaluated_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (team_id, criterion_id)
);
CREATE INDEX IF NOT EXISTS idx_team_evaluations_team ON public.team_evaluations (team_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_evaluations TO authenticated;
GRANT ALL ON public.team_evaluations TO service_role;
ALTER TABLE public.team_evaluations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Portal admins manage evaluations" ON public.team_evaluations FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER trg_team_evaluations_updated_at BEFORE UPDATE ON public.team_evaluations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();