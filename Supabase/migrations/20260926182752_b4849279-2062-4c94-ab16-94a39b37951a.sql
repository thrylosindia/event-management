CREATE TABLE IF NOT EXISTS public.feature_flags (
  key text PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT true,
  label text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.feature_flags TO anon, authenticated;
GRANT INSERT, UPDATE ON public.feature_flags TO authenticated;
GRANT ALL ON public.feature_flags TO service_role;
ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read feature flags" ON public.feature_flags FOR SELECT USING (true);
CREATE POLICY "Coordinators insert feature flags" ON public.feature_flags FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.is_portal_staff('coordinator'));
CREATE POLICY "Coordinators update feature flags" ON public.feature_flags FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.is_portal_staff('coordinator'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.is_portal_staff('coordinator'));
INSERT INTO public.feature_flags(key,label) VALUES
 ('event_pulse','Event Pulse'),('team_finder','Team Finder'),('team_editor','Team Editor'),
 ('live_poll','Live Poll'),('community_wall','Community Wall'),('pitch_timer','Pitch Practice Timer'),
 ('submission_checklist','Submission Readiness Checklist'),('ask_doubt','Ask a Doubt Desk'),
 ('idea_validator','Idea Scorecard'),('schedule_planner','My Hackathon Planner')
ON CONFLICT (key) DO NOTHING;

GRANT SELECT, INSERT ON public.community_messages TO anon, authenticated;
GRANT ALL ON public.community_messages TO service_role;
CREATE POLICY "Coordinators manage community messages" ON public.community_messages FOR ALL TO authenticated
  USING (public.is_portal_staff('coordinator')) WITH CHECK (public.is_portal_staff('coordinator'));
GRANT UPDATE, DELETE ON public.community_messages TO authenticated;