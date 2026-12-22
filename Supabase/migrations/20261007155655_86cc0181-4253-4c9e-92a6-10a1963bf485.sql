-- 1. OTP codes: only backend functions (service role) may touch them.
DROP POLICY IF EXISTS "Anyone can select OTP" ON public.otp_codes;
DROP POLICY IF EXISTS "Anyone can insert OTP" ON public.otp_codes;
DROP POLICY IF EXISTS "Anyone can update OTP" ON public.otp_codes;
REVOKE ALL ON public.otp_codes FROM anon, authenticated;

-- 2. Courses: only admins can change.
DROP POLICY IF EXISTS "Admins can update courses" ON public.courses;
DROP POLICY IF EXISTS "Admins can delete courses" ON public.courses;
DROP POLICY IF EXISTS "Admins can insert courses" ON public.courses;
CREATE POLICY "Admins can insert courses" ON public.courses FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins can update courses" ON public.courses FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins can delete courses" ON public.courses FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));

-- 3. Sponsor logo files: only admins can upload/replace/delete.
DROP POLICY IF EXISTS "Auth sponsor logos update" ON storage.objects;
DROP POLICY IF EXISTS "Auth sponsor logos delete" ON storage.objects;
DROP POLICY IF EXISTS "Auth sponsor logos upload" ON storage.objects;
CREATE POLICY "Admins sponsor logos upload" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='sponsor-logos' AND public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins sponsor logos update" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id='sponsor-logos' AND public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins sponsor logos delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id='sponsor-logos' AND public.has_role(auth.uid(),'admin'));

-- 4. Teams: visitors keep the column-limited public read; signed-in users need admin/staff.
DROP POLICY IF EXISTS teams_select ON public.teams;
CREATE POLICY teams_select_public ON public.teams FOR SELECT TO anon USING (true);
CREATE POLICY teams_select_staff ON public.teams FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.is_portal_staff('team-manager') OR public.is_portal_staff('attendance'));

-- 5. Member credentials: same split (anon column grants already exclude emails/passcodes).
DROP POLICY IF EXISTS "Anyone can view member credentials" ON public.member_credentials;
CREATE POLICY "Public can view member credentials" ON public.member_credentials FOR SELECT TO anon USING (true);
CREATE POLICY "Staff can view member credentials" ON public.member_credentials FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.is_portal_staff('team-manager') OR public.is_portal_staff('attendance'));

-- 6. Team finder: hide owner access codes; requests only via verified RPCs.
REVOKE SELECT ON public.team_finder_posts FROM anon, authenticated;
GRANT SELECT (id, full_name, email, phone, branch, year_label, skills, interests, looking_for, bio, availability, preferred_contact, status, approved, created_at, updated_at)
  ON public.team_finder_posts TO anon, authenticated;
GRANT SELECT ON public.team_finder_posts TO service_role;
DROP POLICY IF EXISTS "Anyone can update team finder requests" ON public.team_finder_requests;
DROP POLICY IF EXISTS "Anyone can view team finder requests" ON public.team_finder_requests;

CREATE OR REPLACE FUNCTION public.team_finder_inbox(_email text, _code text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE e text := lower(trim(coalesce(_email,'')));
BEGIN
  IF e = '' OR NOT EXISTS (SELECT 1 FROM team_finder_posts WHERE lower(email)=e AND owner_access_code = upper(trim(coalesce(_code,'')))) THEN
    RETURN jsonb_build_object('success', false);
  END IF;
  RETURN jsonb_build_object('success', true,
    'incoming', coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC) FROM team_finder_requests r JOIN team_finder_posts p ON p.id=r.post_id WHERE lower(p.email)=e), '[]'::jsonb),
    'mine', coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC) FROM team_finder_requests r WHERE lower(r.requester_email)=e), '[]'::jsonb));
END $$;

CREATE OR REPLACE FUNCTION public.team_finder_respond(_email text, _code text, _request_id uuid, _status text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e text := lower(trim(coalesce(_email,'')));
BEGIN
  IF _status NOT IN ('accepted','rejected') THEN RETURN jsonb_build_object('success', false, 'error', 'Invalid status'); END IF;
  UPDATE team_finder_requests r SET status=_status, responded_at=now()
  FROM team_finder_posts p
  WHERE r.id=_request_id AND p.id=r.post_id AND lower(p.email)=e AND p.owner_access_code = upper(trim(coalesce(_code,'')));
  IF NOT FOUND THEN RETURN jsonb_build_object('success', false, 'error', 'Not found'); END IF;
  RETURN jsonb_build_object('success', true);
END $$;
REVOKE ALL ON FUNCTION public.team_finder_inbox(text,text) FROM public;
REVOKE ALL ON FUNCTION public.team_finder_respond(text,text,uuid,text) FROM public;
GRANT EXECUTE ON FUNCTION public.team_finder_inbox(text,text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.team_finder_respond(text,text,uuid,text) TO anon, authenticated;

-- 7. Activity log for every dashboard change.
CREATE TABLE IF NOT EXISTS public.admin_activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_email text,
  table_name text NOT NULL,
  operation text NOT NULL,
  row_key text,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.admin_activity_log TO authenticated;
GRANT ALL ON public.admin_activity_log TO service_role;
ALTER TABLE public.admin_activity_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can read activity log" ON public.admin_activity_log FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE INDEX IF NOT EXISTS idx_admin_activity_log_created ON public.admin_activity_log (created_at DESC);

CREATE OR REPLACE FUNCTION public.log_admin_activity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o jsonb; n jsonb; k text; actor text := nullif(auth.jwt()->>'email','');
BEGIN
  -- Public visitor actions (e.g. registrations) are not dashboard changes.
  IF actor IS NULL THEN RETURN coalesce(NEW, OLD); END IF;
  IF TG_OP <> 'INSERT' THEN o := to_jsonb(OLD) - 'passcode' - 'member_passcode' - 'access_code' - 'owner_access_code' - 'otp'; END IF;
  IF TG_OP <> 'DELETE' THEN n := to_jsonb(NEW) - 'passcode' - 'member_passcode' - 'access_code' - 'owner_access_code' - 'otp'; END IF;
  k := coalesce(n->>'team_id', o->>'team_id', n->>'key', o->>'key', n->>'id', o->>'id', n->>'email', o->>'email');
  INSERT INTO admin_activity_log(actor_email, table_name, operation, row_key, old_data, new_data)
  VALUES (actor, TG_TABLE_NAME, TG_OP, k, o, n);
  RETURN coalesce(NEW, OLD);
END $$;
REVOKE ALL ON FUNCTION public.log_admin_activity() FROM public, anon, authenticated;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['teams','member_credentials','attendance_staff','user_roles','event_coordinators','panel_judges',
    'judge_round_assignments','judge_team_assignments','judge_scores','feature_flags','site_settings','sponsors','faqs',
    'announcements','prizes','judges','mentors','evaluation_criteria','broadcast_staff','certificate_templates',
    'submission_codes','presentation_assignments','hackathon_themes','highlights','gallery_images','courses',
    'site_notifications','site_resources','refreshments','team_evaluations','team_member_change_requests',
    'attendance_rooms','contact_messages','community_messages','team_finder_posts','surveys','coordinator_notes','event_tasks']
  LOOP
    IF to_regclass('public.'||t) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS trg_admin_activity ON public.%I', t);
      EXECUTE format('CREATE TRIGGER trg_admin_activity AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.log_admin_activity()', t);
    END IF;
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';