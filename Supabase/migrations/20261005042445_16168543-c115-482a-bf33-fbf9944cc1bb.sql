CREATE TABLE public.evaluation_change_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id text NOT NULL,
  criterion_id uuid NOT NULL,
  old_marks numeric, new_marks numeric,
  old_remarks text, new_remarks text,
  changed_by text, reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.evaluation_change_log TO authenticated;
GRANT ALL ON public.evaluation_change_log TO service_role;
ALTER TABLE public.evaluation_change_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view evaluation log" ON public.evaluation_change_log FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.guard_evaluation_update()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Judge-panel averages are system rows; only evaluator (email) rows are locked.
  IF position('@' in coalesce(OLD.evaluated_by,'')) = 0 THEN RETURN NEW; END IF;
  IF NEW.marks IS NOT DISTINCT FROM OLD.marks AND NEW.remarks IS NOT DISTINCT FROM OLD.remarks THEN RETURN NEW; END IF;
  IF current_setting('app.eval_admin_edit', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'These marks are locked. Only a coordinator admin can change them.';
  END IF;
  NEW.evaluated_by := OLD.evaluated_by;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_evaluation_update BEFORE UPDATE ON public.team_evaluations
FOR EACH ROW EXECUTE FUNCTION public.guard_evaluation_update();

CREATE OR REPLACE FUNCTION public.save_coded_evaluation(_code text, _marks jsonb, _remarks text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE mail text := lower(coalesce(auth.jwt()->>'email','')); tid text; k text; v numeric; mx int;
BEGIN
  SELECT sc.team_id INTO tid FROM submission_codes sc JOIN presentation_assignments pa ON pa.team_id = sc.team_id
    WHERE sc.code = upper(_code) AND lower(pa.manager_email) = mail;
  IF tid IS NULL THEN RETURN jsonb_build_object('success',false,'error','Code not assigned to you'); END IF;
  IF EXISTS (SELECT 1 FROM team_evaluations te WHERE te.team_id = tid
      AND te.criterion_id::text IN (SELECT key FROM jsonb_each_text(_marks))) THEN
    RETURN jsonb_build_object('success',false,'error','These marks are already locked. Ask a coordinator admin to change them.');
  END IF;
  FOR k, v IN SELECT key, value::numeric FROM jsonb_each_text(_marks) LOOP
    SELECT max_marks INTO mx FROM evaluation_criteria WHERE id = k::uuid AND active;
    IF mx IS NULL THEN CONTINUE; END IF;
    IF v < 0 OR v > mx THEN RETURN jsonb_build_object('success',false,'error','Marks out of range'); END IF;
    INSERT INTO team_evaluations(team_id, criterion_id, marks, remarks, evaluated_by)
      VALUES (tid, k::uuid, v, nullif(_remarks,''), mail);
  END LOOP;
  RETURN jsonb_build_object('success',true);
END $$;

CREATE OR REPLACE FUNCTION public.admin_update_evaluation(_team_id text, _criterion_id uuid, _marks numeric, _remarks text, _reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o record; mx int; who text := lower(coalesce(auth.jwt()->>'email',''));
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RETURN jsonb_build_object('success',false,'error','Admins only'); END IF;
  IF coalesce(trim(_reason),'') = '' THEN RETURN jsonb_build_object('success',false,'error','A reason is required'); END IF;
  SELECT max_marks INTO mx FROM evaluation_criteria WHERE id = _criterion_id;
  IF mx IS NULL OR _marks < 0 OR _marks > mx THEN RETURN jsonb_build_object('success',false,'error','Marks out of range'); END IF;
  SELECT * INTO o FROM team_evaluations WHERE team_id = _team_id AND criterion_id = _criterion_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('success',false,'error','No marks to change'); END IF;
  PERFORM set_config('app.eval_admin_edit', 'on', true);
  UPDATE team_evaluations SET marks = _marks, remarks = nullif(_remarks,''), updated_at = now()
    WHERE team_id = _team_id AND criterion_id = _criterion_id;
  PERFORM set_config('app.eval_admin_edit', 'off', true);
  INSERT INTO evaluation_change_log(team_id, criterion_id, old_marks, new_marks, old_remarks, new_remarks, changed_by, reason)
    VALUES (_team_id, _criterion_id, o.marks, _marks, o.remarks, nullif(_remarks,''), who, _reason);
  RETURN jsonb_build_object('success',true);
END $$;
REVOKE ALL ON FUNCTION public.admin_update_evaluation(text, uuid, numeric, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_evaluation(text, uuid, numeric, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.guard_evaluation_update() FROM public, anon, authenticated;