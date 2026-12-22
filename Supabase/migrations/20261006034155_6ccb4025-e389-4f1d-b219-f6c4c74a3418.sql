GRANT INSERT ON public.teams TO anon, authenticated;
GRANT INSERT ON public.member_credentials TO anon, authenticated;
GRANT USAGE ON SEQUENCE public.team_serial_seq TO anon, authenticated;
ALTER SEQUENCE public.team_serial_seq RESTART WITH 1;

CREATE OR REPLACE FUNCTION public.judge_save_scores(_team_id text, _round integer, _marks jsonb, _remarks text, _submit boolean)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE j public.panel_judges; c record; v numeric;
BEGIN
  SELECT * INTO j FROM public.panel_judges WHERE lower(email)=lower(coalesce(auth.jwt()->>'email','')) AND active LIMIT 1;
  IF j.id IS NULL THEN RAISE EXCEPTION 'Not an active judge'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.judge_round_assignments WHERE judge_id=j.id AND round=_round) THEN RAISE EXCEPTION 'Round not assigned to you'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.judge_team_assignments WHERE judge_id=j.id AND team_id=_team_id) THEN RAISE EXCEPTION 'Team not assigned to you'; END IF;
  -- One-time marking: any existing sheet for this round is final.
  IF EXISTS (SELECT 1 FROM public.judge_scores s JOIN public.evaluation_criteria ec ON ec.id=s.criterion_id
             WHERE s.judge_id=j.id AND s.team_id=_team_id AND ec.round=_round AND s.status='submitted') THEN
    RAISE EXCEPTION 'Marks already locked for this team. They cannot be changed.';
  END IF;
  FOR c IN SELECT id, max_marks FROM public.evaluation_criteria WHERE active AND round=_round LOOP
    v := coalesce((_marks->>c.id::text)::numeric, 0);
    IF v < 0 OR v > c.max_marks THEN RAISE EXCEPTION 'Marks must be between 0 and %', c.max_marks; END IF;
    INSERT INTO public.judge_scores(judge_id, team_id, criterion_id, round, marks, remarks, status)
    VALUES (j.id, _team_id, c.id, _round, v, _remarks, 'submitted')
    ON CONFLICT (judge_id, team_id, criterion_id) DO UPDATE SET marks=EXCLUDED.marks, remarks=EXCLUDED.remarks, status='submitted', round=EXCLUDED.round;
  END LOOP;
  INSERT INTO public.team_evaluations(team_id, criterion_id, marks, remarks, evaluated_by)
  SELECT _team_id, s.criterion_id, round(avg(s.marks)::numeric, 2), 'Judge panel average', 'Judge panel'
  FROM public.judge_scores s JOIN public.evaluation_criteria ec ON ec.id=s.criterion_id
  WHERE s.team_id=_team_id AND ec.round=_round AND s.status='submitted'
  GROUP BY s.criterion_id
  ON CONFLICT (team_id, criterion_id) DO UPDATE SET marks=EXCLUDED.marks, remarks=EXCLUDED.remarks, evaluated_by=EXCLUDED.evaluated_by, updated_at=now();
  RETURN jsonb_build_object('ok', true, 'status', 'submitted');
END $function$;
NOTIFY pgrst, 'reload schema';