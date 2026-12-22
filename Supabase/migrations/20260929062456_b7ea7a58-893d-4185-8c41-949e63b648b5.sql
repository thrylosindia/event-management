CREATE TABLE public.event_coordinators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL, role text, phone text, email text, photo_url text,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.event_coordinators TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.event_coordinators TO authenticated;
GRANT ALL ON public.event_coordinators TO service_role;
ALTER TABLE public.event_coordinators ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view coordinators" ON public.event_coordinators FOR SELECT USING (true);
CREATE POLICY "Admins manage coordinators" ON public.event_coordinators FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER trg_event_coordinators_updated BEFORE UPDATE ON public.event_coordinators FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
INSERT INTO public.event_coordinators(name, role, display_order) VALUES ('Prem','Coordinator',1),('Vanshika Dixit','Coordinator',2),('Aman Chapadiya','Coordinator',3);

CREATE TABLE public.panel_judges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL, email text NOT NULL UNIQUE, photo_url text, expertise text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.panel_judges TO authenticated;
GRANT ALL ON public.panel_judges TO service_role;
ALTER TABLE public.panel_judges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage panel judges" ON public.panel_judges FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER trg_panel_judges_updated BEFORE UPDATE ON public.panel_judges FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.judge_round_assignments (
  judge_id uuid NOT NULL REFERENCES public.panel_judges(id) ON DELETE CASCADE,
  round integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (judge_id, round));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.judge_round_assignments TO authenticated;
GRANT ALL ON public.judge_round_assignments TO service_role;
ALTER TABLE public.judge_round_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage judge rounds" ON public.judge_round_assignments FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.judge_team_assignments (
  judge_id uuid NOT NULL REFERENCES public.panel_judges(id) ON DELETE CASCADE,
  team_id text NOT NULL REFERENCES public.teams(team_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (judge_id, team_id));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.judge_team_assignments TO authenticated;
GRANT ALL ON public.judge_team_assignments TO service_role;
ALTER TABLE public.judge_team_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage judge teams" ON public.judge_team_assignments FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.judge_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  judge_id uuid NOT NULL REFERENCES public.panel_judges(id) ON DELETE CASCADE,
  team_id text NOT NULL REFERENCES public.teams(team_id) ON DELETE CASCADE,
  criterion_id uuid NOT NULL REFERENCES public.evaluation_criteria(id) ON DELETE CASCADE,
  round integer NOT NULL,
  marks numeric NOT NULL DEFAULT 0,
  remarks text,
  status text NOT NULL DEFAULT 'draft',
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (judge_id, team_id, criterion_id));
CREATE INDEX idx_judge_scores_team ON public.judge_scores(team_id);
GRANT SELECT, UPDATE, DELETE ON public.judge_scores TO authenticated;
GRANT ALL ON public.judge_scores TO service_role;
ALTER TABLE public.judge_scores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view judge scores" ON public.judge_scores FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins update judge scores" ON public.judge_scores FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins delete judge scores" ON public.judge_scores FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER trg_judge_scores_updated BEFORE UPDATE ON public.judge_scores FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Rooms only for finalists
CREATE OR REPLACE FUNCTION public.enforce_finalist_room() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF NEW.room_number IS NOT NULL AND btrim(NEW.room_number) <> ''
     AND (TG_OP='INSERT' OR NEW.room_number IS DISTINCT FROM OLD.room_number)
     AND NOT COALESCE(NEW.is_finalist,false) THEN
    RAISE EXCEPTION 'Rooms can only be allocated to finalist teams (%)', NEW.team_id;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_enforce_finalist_room BEFORE INSERT OR UPDATE ON public.teams FOR EACH ROW EXECUTE FUNCTION public.enforce_finalist_room();

-- Winners publish switch
CREATE OR REPLACE FUNCTION public.set_winners_published(_published boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Not authorized'; END IF;
  INSERT INTO public.site_settings(key, value) VALUES ('winners', jsonb_build_object('published', _published))
  ON CONFLICT (key) DO UPDATE SET value = jsonb_build_object('published', _published), updated_at = now();
  RETURN jsonb_build_object('published', _published);
END $$;

-- Judge panel
CREATE OR REPLACE FUNCTION public.judge_my_panel() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE j public.panel_judges; rounds int[];
BEGIN
  SELECT * INTO j FROM public.panel_judges WHERE lower(email)=lower(coalesce(auth.jwt()->>'email','')) AND active LIMIT 1;
  IF j.id IS NULL THEN RETURN jsonb_build_object('authorized', false); END IF;
  SELECT coalesce(array_agg(round ORDER BY round), '{}') INTO rounds FROM public.judge_round_assignments WHERE judge_id=j.id;
  RETURN jsonb_build_object(
    'authorized', true,
    'judge', jsonb_build_object('id', j.id, 'name', j.name, 'photo_url', j.photo_url, 'expertise', j.expertise),
    'rounds', to_jsonb(rounds),
    'criteria', coalesce((SELECT jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'description',c.description,'max_marks',c.max_marks,'round',c.round) ORDER BY c.round, c.display_order)
        FROM public.evaluation_criteria c WHERE c.active AND c.round = ANY(rounds)), '[]'::jsonb),
    'teams', coalesce((SELECT jsonb_agg(jsonb_build_object('team_id',t.team_id,'team_name',t.team_name,'team_logo_url',t.team_logo_url,'winner_photo_url',t.winner_photo_url,'room_number',t.room_number,'team_leader',t.team_leader,'team_members',t.team_members,'members',t.public_member_details) ORDER BY t.team_id)
        FROM public.judge_team_assignments a JOIN public.teams t ON t.team_id=a.team_id WHERE a.judge_id=j.id), '[]'::jsonb),
    'scores', coalesce((SELECT jsonb_agg(jsonb_build_object('team_id',s.team_id,'criterion_id',s.criterion_id,'round',s.round,'marks',s.marks,'remarks',s.remarks,'status',s.status))
        FROM public.judge_scores s WHERE s.judge_id=j.id), '[]'::jsonb));
END $$;

CREATE OR REPLACE FUNCTION public.judge_save_scores(_team_id text, _round integer, _marks jsonb, _remarks text, _submit boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE j public.panel_judges; c record; v numeric;
BEGIN
  SELECT * INTO j FROM public.panel_judges WHERE lower(email)=lower(coalesce(auth.jwt()->>'email','')) AND active LIMIT 1;
  IF j.id IS NULL THEN RAISE EXCEPTION 'Not an active judge'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.judge_round_assignments WHERE judge_id=j.id AND round=_round) THEN RAISE EXCEPTION 'Round not assigned to you'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.judge_team_assignments WHERE judge_id=j.id AND team_id=_team_id) THEN RAISE EXCEPTION 'Team not assigned to you'; END IF;
  IF EXISTS (SELECT 1 FROM public.judge_scores s JOIN public.evaluation_criteria ec ON ec.id=s.criterion_id
             WHERE s.judge_id=j.id AND s.team_id=_team_id AND ec.round=_round AND s.status='submitted') THEN
    RAISE EXCEPTION 'This score sheet is locked. Ask a coordinator to unlock it.';
  END IF;
  FOR c IN SELECT id, max_marks FROM public.evaluation_criteria WHERE active AND round=_round LOOP
    v := coalesce((_marks->>c.id::text)::numeric, 0);
    IF v < 0 OR v > c.max_marks THEN RAISE EXCEPTION 'Marks must be between 0 and %', c.max_marks; END IF;
    INSERT INTO public.judge_scores(judge_id, team_id, criterion_id, round, marks, remarks, status)
    VALUES (j.id, _team_id, c.id, _round, v, _remarks, CASE WHEN _submit THEN 'submitted' ELSE 'draft' END)
    ON CONFLICT (judge_id, team_id, criterion_id) DO UPDATE SET marks=EXCLUDED.marks, remarks=EXCLUDED.remarks, status=EXCLUDED.status, round=EXCLUDED.round;
  END LOOP;
  IF _submit THEN
    INSERT INTO public.team_evaluations(team_id, criterion_id, marks, remarks, evaluated_by)
    SELECT _team_id, s.criterion_id, round(avg(s.marks)::numeric, 2), 'Judge panel average', 'Judge panel'
    FROM public.judge_scores s JOIN public.evaluation_criteria ec ON ec.id=s.criterion_id
    WHERE s.team_id=_team_id AND ec.round=_round AND s.status='submitted'
    GROUP BY s.criterion_id
    ON CONFLICT (team_id, criterion_id) DO UPDATE SET marks=EXCLUDED.marks, remarks=EXCLUDED.remarks, evaluated_by=EXCLUDED.evaluated_by, updated_at=now();
  END IF;
  RETURN jsonb_build_object('ok', true, 'status', CASE WHEN _submit THEN 'submitted' ELSE 'draft' END);
END $$;

REVOKE EXECUTE ON FUNCTION public.judge_my_panel() FROM anon;
REVOKE EXECUTE ON FUNCTION public.judge_save_scores(text,integer,jsonb,text,boolean) FROM anon;
REVOKE EXECUTE ON FUNCTION public.set_winners_published(boolean) FROM anon;
INSERT INTO public.feature_flags(key, enabled, label) VALUES ('judge_panel', true, 'Judge panel'), ('winners_section', true, 'Winners section') ON CONFLICT (key) DO NOTHING;