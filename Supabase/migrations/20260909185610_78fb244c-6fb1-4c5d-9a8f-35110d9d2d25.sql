
-- ============ helper: broadcast role check ============
CREATE OR REPLACE FUNCTION public.has_broadcast_role(_roles text[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.attendance_staff s
    WHERE lower(s.email) = lower(coalesce(auth.jwt() ->> 'email',''))
      AND (
        s.portal = 'coordinator'
        OR (s.portal = 'broadcast' AND (s.sections && _roles OR 'super' = ANY(s.sections)))
      )
  )
$$;

CREATE OR REPLACE FUNCTION public.is_broadcast_staff()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.attendance_staff s
    WHERE lower(s.email) = lower(coalesce(auth.jwt() ->> 'email',''))
      AND s.portal IN ('coordinator','broadcast')
  )
$$;

-- ============ broadcast_state (single row) ============
CREATE TABLE public.broadcast_state (
  id text PRIMARY KEY DEFAULT 'live',
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.broadcast_state TO anon, authenticated;
GRANT INSERT, UPDATE ON public.broadcast_state TO authenticated;
GRANT ALL ON public.broadcast_state TO service_role;
ALTER TABLE public.broadcast_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "state public read" ON public.broadcast_state FOR SELECT USING (true);
CREATE POLICY "state staff write" ON public.broadcast_state FOR UPDATE TO authenticated
  USING (public.has_broadcast_role(ARRAY['super','director','graphics','camera','coordinator']))
  WITH CHECK (public.has_broadcast_role(ARRAY['super','director','graphics','camera','coordinator']));
CREATE POLICY "state staff insert" ON public.broadcast_state FOR INSERT TO authenticated
  WITH CHECK (public.has_broadcast_role(ARRAY['super','director']));
CREATE TRIGGER trg_broadcast_state_updated BEFORE UPDATE ON public.broadcast_state
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.broadcast_state (id, state) VALUES ('live', '{}'::jsonb);

-- ============ cameras ============
CREATE TABLE public.broadcast_cameras (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slot integer NOT NULL UNIQUE,
  name text NOT NULL,
  operator_name text,
  operator_email text,
  scene_name text,
  is_live boolean NOT NULL DEFAULT false,
  streaming boolean NOT NULL DEFAULT false,
  mic_muted boolean NOT NULL DEFAULT false,
  fps integer,
  resolution text,
  battery integer,
  network text,
  facing text,
  last_seen timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.broadcast_cameras TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.broadcast_cameras TO authenticated;
GRANT ALL ON public.broadcast_cameras TO service_role;
ALTER TABLE public.broadcast_cameras ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cameras public read" ON public.broadcast_cameras FOR SELECT USING (true);
CREATE POLICY "cameras staff manage" ON public.broadcast_cameras FOR ALL TO authenticated
  USING (public.has_broadcast_role(ARRAY['super','director','camera']))
  WITH CHECK (public.has_broadcast_role(ARRAY['super','director','camera']));
CREATE TRIGGER trg_broadcast_cameras_updated BEFORE UPDATE ON public.broadcast_cameras
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.broadcast_camera_access (
  camera_id uuid PRIMARY KEY REFERENCES public.broadcast_cameras(id) ON DELETE CASCADE,
  access_code text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.broadcast_camera_access TO authenticated;
GRANT ALL ON public.broadcast_camera_access TO service_role;
ALTER TABLE public.broadcast_camera_access ENABLE ROW LEVEL SECURITY;
CREATE POLICY "camera codes staff" ON public.broadcast_camera_access FOR ALL TO authenticated
  USING (public.has_broadcast_role(ARRAY['super','director','camera']))
  WITH CHECK (public.has_broadcast_role(ARRAY['super','director','camera']));

INSERT INTO public.broadcast_cameras (slot, name, scene_name) VALUES
  (1,'MAIN STAGE','01 — MAIN STAGE'),
  (2,'SPEAKER CLOSE-UP','02 — SPEAKER'),
  (3,'AUDIENCE','03 — AUDIENCE'),
  (4,'ROAMING','04 — ROAMING'),
  (5,'SIDE STAGE','05 — SIDE STAGE');
INSERT INTO public.broadcast_camera_access (camera_id, access_code)
  SELECT id, 'CAM' || lpad(slot::text,2,'0') || '-' || upper(substr(md5(random()::text),1,5)) FROM public.broadcast_cameras;

-- ============ speakers ============
CREATE TABLE public.broadcast_speakers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  designation text,
  organization text,
  photo_url text,
  bio text,
  session_title text,
  display_title text,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.broadcast_speakers TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.broadcast_speakers TO authenticated;
GRANT ALL ON public.broadcast_speakers TO service_role;
ALTER TABLE public.broadcast_speakers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "speakers public read" ON public.broadcast_speakers FOR SELECT USING (true);
CREATE POLICY "speakers staff manage" ON public.broadcast_speakers FOR ALL TO authenticated
  USING (public.has_broadcast_role(ARRAY['super','director','graphics','coordinator']))
  WITH CHECK (public.has_broadcast_role(ARRAY['super','director','graphics','coordinator']));
CREATE TRIGGER trg_broadcast_speakers_updated BEFORE UPDATE ON public.broadcast_speakers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ sessions ============
CREATE TABLE public.broadcast_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  speaker_name text,
  room text,
  starts_at timestamptz,
  ends_at timestamptz,
  status text NOT NULL DEFAULT 'upcoming',
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.broadcast_sessions TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.broadcast_sessions TO authenticated;
GRANT ALL ON public.broadcast_sessions TO service_role;
ALTER TABLE public.broadcast_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sessions public read" ON public.broadcast_sessions FOR SELECT USING (true);
CREATE POLICY "sessions staff manage" ON public.broadcast_sessions FOR ALL TO authenticated
  USING (public.has_broadcast_role(ARRAY['super','director','coordinator','graphics']))
  WITH CHECK (public.has_broadcast_role(ARRAY['super','director','coordinator','graphics']));
CREATE TRIGGER trg_broadcast_sessions_updated BEFORE UPDATE ON public.broadcast_sessions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ assets ============
CREATE TABLE public.broadcast_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  url text NOT NULL,
  kind text NOT NULL DEFAULT 'image',
  favorite boolean NOT NULL DEFAULT false,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.broadcast_assets TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.broadcast_assets TO authenticated;
GRANT ALL ON public.broadcast_assets TO service_role;
ALTER TABLE public.broadcast_assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "assets public read" ON public.broadcast_assets FOR SELECT USING (true);
CREATE POLICY "assets staff manage" ON public.broadcast_assets FOR ALL TO authenticated
  USING (public.has_broadcast_role(ARRAY['super','director','graphics']))
  WITH CHECK (public.has_broadcast_role(ARRAY['super','director','graphics']));
CREATE TRIGGER trg_broadcast_assets_updated BEFORE UPDATE ON public.broadcast_assets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ saved graphics / presets ============
CREATE TABLE public.broadcast_graphics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template text NOT NULL,
  name text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.broadcast_graphics TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.broadcast_graphics TO authenticated;
GRANT ALL ON public.broadcast_graphics TO service_role;
ALTER TABLE public.broadcast_graphics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "graphics public read" ON public.broadcast_graphics FOR SELECT USING (true);
CREATE POLICY "graphics staff manage" ON public.broadcast_graphics FOR ALL TO authenticated
  USING (public.has_broadcast_role(ARRAY['super','director','graphics']))
  WITH CHECK (public.has_broadcast_role(ARRAY['super','director','graphics']));
CREATE TRIGGER trg_broadcast_graphics_updated BEFORE UPDATE ON public.broadcast_graphics
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ OBS link ============
CREATE TABLE public.broadcast_obs (
  id text PRIMARY KEY DEFAULT 'obs',
  connected boolean NOT NULL DEFAULT false,
  current_scene text,
  preview_scene text,
  scenes jsonb NOT NULL DEFAULT '[]'::jsonb,
  streaming boolean NOT NULL DEFAULT false,
  recording boolean NOT NULL DEFAULT false,
  stream_started_at timestamptz,
  stats jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_seen timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.broadcast_obs TO anon, authenticated;
GRANT ALL ON public.broadcast_obs TO service_role;
ALTER TABLE public.broadcast_obs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "obs public read" ON public.broadcast_obs FOR SELECT USING (true);
INSERT INTO public.broadcast_obs (id) VALUES ('obs');

CREATE TABLE public.broadcast_obs_commands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  command text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending',
  result jsonb,
  issued_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.broadcast_obs_commands TO authenticated;
GRANT ALL ON public.broadcast_obs_commands TO service_role;
ALTER TABLE public.broadcast_obs_commands ENABLE ROW LEVEL SECURITY;
CREATE POLICY "obs cmd staff read" ON public.broadcast_obs_commands FOR SELECT TO authenticated
  USING (public.is_broadcast_staff());
CREATE POLICY "obs cmd staff insert" ON public.broadcast_obs_commands FOR INSERT TO authenticated
  WITH CHECK (public.has_broadcast_role(ARRAY['super','director','camera','graphics']));
CREATE INDEX idx_obs_cmd_pending ON public.broadcast_obs_commands (status, created_at);

-- ============ audit log ============
CREATE TABLE public.broadcast_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor text,
  action text NOT NULL,
  detail text,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.broadcast_audit TO authenticated;
GRANT ALL ON public.broadcast_audit TO service_role;
ALTER TABLE public.broadcast_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY "audit staff read" ON public.broadcast_audit FOR SELECT TO authenticated USING (public.is_broadcast_staff());
CREATE POLICY "audit staff insert" ON public.broadcast_audit FOR INSERT TO authenticated WITH CHECK (public.is_broadcast_staff());
CREATE INDEX idx_broadcast_audit_created ON public.broadcast_audit (created_at DESC);

-- ============ camera operator RPCs (access-code based) ============
CREATE OR REPLACE FUNCTION public.camera_claim(_code text, _operator text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cam public.broadcast_cameras%ROWTYPE; cid uuid;
BEGIN
  SELECT camera_id INTO cid FROM public.broadcast_camera_access WHERE upper(access_code) = upper(trim(_code));
  IF cid IS NULL THEN RETURN jsonb_build_object('ok', false, 'error', 'Invalid camera code'); END IF;
  UPDATE public.broadcast_cameras
     SET operator_name = coalesce(nullif(trim(_operator),''), operator_name), last_seen = now()
   WHERE id = cid RETURNING * INTO cam;
  RETURN jsonb_build_object('ok', true, 'camera', to_jsonb(cam));
END; $$;

CREATE OR REPLACE FUNCTION public.camera_heartbeat(_code text, _telemetry jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cam public.broadcast_cameras%ROWTYPE; cid uuid;
BEGIN
  SELECT camera_id INTO cid FROM public.broadcast_camera_access WHERE upper(access_code) = upper(trim(_code));
  IF cid IS NULL THEN RETURN jsonb_build_object('ok', false, 'error', 'Invalid camera code'); END IF;
  UPDATE public.broadcast_cameras SET
    streaming  = coalesce((_telemetry->>'streaming')::boolean, streaming),
    mic_muted  = coalesce((_telemetry->>'mic_muted')::boolean, mic_muted),
    fps        = coalesce((_telemetry->>'fps')::int, fps),
    resolution = coalesce(_telemetry->>'resolution', resolution),
    battery    = coalesce((_telemetry->>'battery')::int, battery),
    network    = coalesce(_telemetry->>'network', network),
    facing     = coalesce(_telemetry->>'facing', facing),
    last_seen  = now()
  WHERE id = cid RETURNING * INTO cam;
  RETURN jsonb_build_object('ok', true, 'camera', to_jsonb(cam));
END; $$;

GRANT EXECUTE ON FUNCTION public.camera_claim(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.camera_heartbeat(text, jsonb) TO anon, authenticated;

-- ============ realtime ============
ALTER TABLE public.broadcast_state REPLICA IDENTITY FULL;
ALTER TABLE public.broadcast_cameras REPLICA IDENTITY FULL;
ALTER TABLE public.broadcast_obs REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.broadcast_state;
ALTER PUBLICATION supabase_realtime ADD TABLE public.broadcast_cameras;
ALTER PUBLICATION supabase_realtime ADD TABLE public.broadcast_obs;
ALTER PUBLICATION supabase_realtime ADD TABLE public.broadcast_sessions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.broadcast_audit;
