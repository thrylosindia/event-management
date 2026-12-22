CREATE TABLE IF NOT EXISTS public.submission_codes (
  team_id text PRIMARY KEY REFERENCES public.teams(team_id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.submission_codes TO authenticated;
GRANT ALL ON public.submission_codes TO service_role;
ALTER TABLE public.submission_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage submission codes" ON public.submission_codes FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE IF NOT EXISTS public.coordinator_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  body text NOT NULL,
  author text,
  pinned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coordinator_notes TO authenticated;
GRANT ALL ON public.coordinator_notes TO service_role;
ALTER TABLE public.coordinator_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage notes" ON public.coordinator_notes FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE IF NOT EXISTS public.event_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  phase text NOT NULL DEFAULT 'general',
  due_at timestamptz,
  assignee text,
  done boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.event_tasks TO authenticated;
GRANT ALL ON public.event_tasks TO service_role;
ALTER TABLE public.event_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage tasks" ON public.event_tasks FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER event_tasks_updated BEFORE UPDATE ON public.event_tasks FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.admin_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor text,
  action text NOT NULL,
  target text,
  reason text NOT NULL,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.admin_decisions TO authenticated;
GRANT ALL ON public.admin_decisions TO service_role;
ALTER TABLE public.admin_decisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read decisions" ON public.admin_decisions FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins log decisions" ON public.admin_decisions FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.gen_submission_code() RETURNS text LANGUAGE plpgsql SET search_path = public AS $$
DECLARE c text; chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
BEGIN
  LOOP
    c := 'EVAL-';
    FOR i IN 1..4 LOOP c := c || substr(chars, 1 + floor(random()*length(chars))::int, 1); END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM submission_codes WHERE code = c);
  END LOOP;
  RETURN c;
END $$;

CREATE OR REPLACE FUNCTION public.ensure_submission_codes() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int := 0; t record;
BEGIN
  IF NOT has_role(auth.uid(),'admin') THEN RETURN jsonb_build_object('success',false,'error','Admins only'); END IF;
  FOR t IN SELECT team_id FROM teams WHERE team_id NOT IN (SELECT team_id FROM submission_codes) LOOP
    INSERT INTO submission_codes(team_id, code) VALUES (t.team_id, gen_submission_code()); n := n + 1;
  END LOOP;
  RETURN jsonb_build_object('success',true,'created',n);
END $$;

CREATE OR REPLACE FUNCTION public.regenerate_submission_codes() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t record;
BEGIN
  IF NOT has_role(auth.uid(),'admin') THEN RETURN jsonb_build_object('success',false,'error','Admins only'); END IF;
  DELETE FROM submission_codes WHERE true;
  FOR t IN SELECT team_id FROM teams LOOP
    INSERT INTO submission_codes(team_id, code) VALUES (t.team_id, gen_submission_code());
  END LOOP;
  RETURN jsonb_build_object('success',true);
END $$;

CREATE OR REPLACE FUNCTION public.evaluator_submissions() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE mail text := lower(coalesce(auth.jwt()->>'email',''));
BEGIN
  IF mail = '' OR NOT (is_portal_staff('presentation') OR is_portal_staff('coordinator') OR has_role(auth.uid(),'admin')) THEN
    RETURN jsonb_build_object('success',false,'error','No presentation access');
  END IF;
  INSERT INTO submission_codes(team_id, code)
    SELECT pa.team_id, gen_submission_code() FROM presentation_assignments pa
    WHERE lower(pa.manager_email) = mail AND pa.team_id NOT IN (SELECT team_id FROM submission_codes);
  RETURN jsonb_build_object('success',true,'items', coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'code', sc.code,
      'file_url', (SELECT s.file_url FROM team_submissions s WHERE s.team_id = pa.team_id AND s.file_url IS NOT NULL ORDER BY s.uploaded_at DESC LIMIT 1),
      'file_type', (SELECT s.file_type FROM team_submissions s WHERE s.team_id = pa.team_id AND s.file_url IS NOT NULL ORDER BY s.uploaded_at DESC LIMIT 1),
      'marks', coalesce((SELECT jsonb_object_agg(e.criterion_id, e.marks) FROM team_evaluations e WHERE e.team_id = pa.team_id), '{}'::jsonb),
      'remarks', (SELECT e.remarks FROM team_evaluations e WHERE e.team_id = pa.team_id AND e.remarks IS NOT NULL LIMIT 1)
    ) ORDER BY sc.code)
    FROM presentation_assignments pa JOIN submission_codes sc ON sc.team_id = pa.team_id
    WHERE lower(pa.manager_email) = mail), '[]'::jsonb));
END $$;

CREATE OR REPLACE FUNCTION public.save_coded_evaluation(_code text, _marks jsonb, _remarks text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE mail text := lower(coalesce(auth.jwt()->>'email','')); tid text; k text; v numeric; mx int;
BEGIN
  SELECT sc.team_id INTO tid FROM submission_codes sc JOIN presentation_assignments pa ON pa.team_id = sc.team_id
    WHERE sc.code = upper(_code) AND lower(pa.manager_email) = mail;
  IF tid IS NULL THEN RETURN jsonb_build_object('success',false,'error','Code not assigned to you'); END IF;
  FOR k, v IN SELECT key, value::numeric FROM jsonb_each_text(_marks) LOOP
    SELECT max_marks INTO mx FROM evaluation_criteria WHERE id = k::uuid AND active;
    IF mx IS NULL THEN CONTINUE; END IF;
    IF v < 0 OR v > mx THEN RETURN jsonb_build_object('success',false,'error','Marks out of range'); END IF;
    INSERT INTO team_evaluations(team_id, criterion_id, marks, remarks, evaluated_by)
      VALUES (tid, k::uuid, v, nullif(_remarks,''), mail)
      ON CONFLICT (team_id, criterion_id) DO UPDATE SET marks = EXCLUDED.marks, remarks = EXCLUDED.remarks, evaluated_by = EXCLUDED.evaluated_by, updated_at = now();
  END LOOP;
  RETURN jsonb_build_object('success',true);
END $$;

GRANT EXECUTE ON FUNCTION public.evaluator_submissions() TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_coded_evaluation(text,jsonb,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_submission_codes() TO authenticated;
GRANT EXECUTE ON FUNCTION public.regenerate_submission_codes() TO authenticated;

INSERT INTO public.feature_flags(key, enabled, label) VALUES
 ('coordinators_section', true, 'Coordinators section'),
 ('tool_command_center', true, 'Live Event Command Center'),
 ('tool_event_control', true, 'Event Control Panel'),
 ('tool_shortlisting', true, 'Shortlisting & Winner Engine'),
 ('tool_judging', true, 'Judging Control Center'),
 ('tool_risk', true, 'Risk & Anomaly Center'),
 ('tool_room_map', true, 'Live Room Command Map'),
 ('tool_timeline', true, 'Event Timeline Orchestrator'),
 ('tool_override', true, 'Emergency Override Center'),
 ('tool_audit', true, 'Audit & Decision Center'),
 ('tool_intelligence', true, 'Event Intelligence Dashboard')
ON CONFLICT (key) DO NOTHING;