ALTER TABLE public.attendance_staff ADD COLUMN IF NOT EXISTS sections text[] NOT NULL DEFAULT '{}';

CREATE OR REPLACE FUNCTION public.is_portal_staff(_portal text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.attendance_staff s
    WHERE s.portal = _portal
      AND lower(s.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
$$;

CREATE OR REPLACE FUNCTION public.my_staff_access()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('portal', s.portal, 'label', s.label, 'room', s.room, 'sections', s.sections)), '[]'::jsonb)
  FROM public.attendance_staff s
  WHERE lower(s.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
$$;

DROP POLICY IF EXISTS "Staff can view their own access row" ON public.attendance_staff;
CREATE POLICY "Staff can view their own access row" ON public.attendance_staff
FOR SELECT TO authenticated
USING (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

DROP POLICY IF EXISTS "Team managers can view teams" ON public.teams;
CREATE POLICY "Team managers can view teams" ON public.teams
FOR SELECT TO authenticated USING (public.is_portal_staff('team-manager'));

DROP POLICY IF EXISTS "Team managers can view submissions" ON public.team_submissions;
CREATE POLICY "Team managers can view submissions" ON public.team_submissions
FOR SELECT TO authenticated USING (public.is_portal_staff('team-manager'));

DROP POLICY IF EXISTS "Team managers can view evaluations" ON public.team_evaluations;
CREATE POLICY "Team managers can view evaluations" ON public.team_evaluations
FOR SELECT TO authenticated USING (public.is_portal_staff('team-manager'));

DROP POLICY IF EXISTS "Portal staff can view criteria" ON public.evaluation_criteria;
CREATE POLICY "Portal staff can view criteria" ON public.evaluation_criteria
FOR SELECT TO authenticated USING (public.is_portal_staff('team-manager') OR public.is_portal_staff('presentation'));

DROP POLICY IF EXISTS "Team managers can view assignments" ON public.presentation_assignments;
CREATE POLICY "Team managers can view assignments" ON public.presentation_assignments
FOR SELECT TO authenticated USING (public.is_portal_staff('team-manager'));

DROP POLICY IF EXISTS "Team managers can view attendance records" ON public.attendance_records;
CREATE POLICY "Team managers can view attendance records" ON public.attendance_records
FOR SELECT TO authenticated USING (public.is_portal_staff('team-manager'));

DROP POLICY IF EXISTS "Team managers can view attendance sessions" ON public.attendance_sessions;
CREATE POLICY "Team managers can view attendance sessions" ON public.attendance_sessions
FOR SELECT TO authenticated USING (public.is_portal_staff('team-manager'));

DROP POLICY IF EXISTS "Team managers can view feedback" ON public.feedback;
CREATE POLICY "Team managers can view feedback" ON public.feedback
FOR SELECT TO authenticated USING (public.is_portal_staff('team-manager'));