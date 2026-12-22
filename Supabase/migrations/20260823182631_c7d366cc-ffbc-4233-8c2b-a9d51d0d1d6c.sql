CREATE TABLE public.staff_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_email text NOT NULL,
  staff_name text,
  action text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.staff_audit TO authenticated;
GRANT ALL ON public.staff_audit TO service_role;

ALTER TABLE public.staff_audit ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can insert own audit entries"
ON public.staff_audit FOR INSERT TO authenticated
WITH CHECK (
  lower(staff_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  AND (public.is_portal_staff('team-manager') OR public.is_portal_staff('coordinator') OR public.has_role(auth.uid(), 'admin'))
);

CREATE POLICY "Coordinators can read audit entries"
ON public.staff_audit FOR SELECT TO authenticated
USING (public.is_portal_staff('coordinator') OR public.has_role(auth.uid(), 'admin'));

ALTER TABLE public.contact_messages ADD COLUMN IF NOT EXISTS reply text;
ALTER TABLE public.contact_messages ADD COLUMN IF NOT EXISTS replied_at timestamptz;
ALTER TABLE public.contact_messages ADD COLUMN IF NOT EXISTS replied_by text;

DROP POLICY IF EXISTS "Admins can insert announcements" ON public.announcements;
CREATE POLICY "Admins can insert announcements" ON public.announcements FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.is_portal_staff('coordinator'));

DROP POLICY IF EXISTS "Admins can update announcements" ON public.announcements;
CREATE POLICY "Admins can update announcements" ON public.announcements FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.is_portal_staff('coordinator'));

DROP POLICY IF EXISTS "Admins can delete announcements" ON public.announcements;
CREATE POLICY "Admins can delete announcements" ON public.announcements FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.is_portal_staff('coordinator'));

CREATE POLICY "Team managers can update teams"
ON public.teams FOR UPDATE TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.attendance_staff s
  WHERE s.portal = 'team-manager'
    AND lower(s.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    AND 'teams' = ANY(s.sections)
));

CREATE POLICY "Staff can view messages"
ON public.contact_messages FOR SELECT TO authenticated
USING (
  public.is_portal_staff('coordinator') OR EXISTS (
    SELECT 1 FROM public.attendance_staff s
    WHERE s.portal = 'team-manager'
      AND lower(s.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      AND 'messages' = ANY(s.sections)
  )
);

CREATE POLICY "Staff can reply to messages"
ON public.contact_messages FOR UPDATE TO authenticated
USING (
  public.is_portal_staff('coordinator') OR EXISTS (
    SELECT 1 FROM public.attendance_staff s
    WHERE s.portal = 'team-manager'
      AND lower(s.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      AND 'messages' = ANY(s.sections)
  )
);