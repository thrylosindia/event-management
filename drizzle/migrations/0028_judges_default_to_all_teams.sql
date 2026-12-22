DO $do$
DECLARE d text;
BEGIN
  SELECT pg_get_functiondef('public.judge_my_panel()'::regprocedure) INTO d;
  d := replace(d, $a$WHERE lower(email)=lower(coalesce(auth.jwt()->>'email','')) AND active$a$, $a$WHERE lower(trim(email))=lower(trim(coalesce(auth.jwt()->>'email',''))) AND active$a$);
  d := replace(d, $a$FROM public.judge_round_assignments WHERE judge_id=j.id;$a$,
    $a$FROM public.judge_round_assignments WHERE judge_id=j.id;
  IF coalesce(array_length(rounds,1),0)=0 THEN
    SELECT coalesce(array_agg(DISTINCT round ORDER BY round), '{}') INTO rounds FROM public.evaluation_criteria WHERE active;
  END IF;$a$);
  d := replace(d, $a$FROM public.judge_team_assignments a JOIN public.teams t ON t.team_id=a.team_id WHERE a.judge_id=j.id)$a$,
    $a$FROM public.teams t WHERE (EXISTS (SELECT 1 FROM public.judge_team_assignments a WHERE a.judge_id=j.id AND a.team_id=t.team_id)
          OR (NOT EXISTS (SELECT 1 FROM public.judge_team_assignments a WHERE a.judge_id=j.id) AND t.payment_status='approved')))$a$);
  EXECUTE d;
  SELECT pg_get_functiondef('public.judge_save_scores(text,integer,jsonb,text,boolean)'::regprocedure) INTO d;
  d := replace(d, $a$WHERE lower(email)=lower(coalesce(auth.jwt()->>'email','')) AND active$a$, $a$WHERE lower(trim(email))=lower(trim(coalesce(auth.jwt()->>'email',''))) AND active$a$);
  d := replace(d, $a$IF NOT EXISTS (SELECT 1 FROM public.judge_round_assignments WHERE judge_id=j.id AND round=_round)$a$,
    $a$IF NOT EXISTS (SELECT 1 FROM public.judge_round_assignments WHERE judge_id=j.id AND round=_round)
     AND (EXISTS (SELECT 1 FROM public.judge_round_assignments WHERE judge_id=j.id) OR NOT EXISTS (SELECT 1 FROM public.evaluation_criteria WHERE active AND round=_round))$a$);
  d := replace(d, $a$IF NOT EXISTS (SELECT 1 FROM public.judge_team_assignments WHERE judge_id=j.id AND team_id=_team_id)$a$,
    $a$IF NOT EXISTS (SELECT 1 FROM public.judge_team_assignments WHERE judge_id=j.id AND team_id=_team_id)
     AND (EXISTS (SELECT 1 FROM public.judge_team_assignments WHERE judge_id=j.id) OR NOT EXISTS (SELECT 1 FROM public.teams WHERE team_id=_team_id AND payment_status='approved'))$a$);
  EXECUTE d;
END $do$;