CREATE OR REPLACE FUNCTION public.judge_shared_progress()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE jid uuid;
BEGIN
  SELECT id INTO jid FROM public.panel_judges
   WHERE lower(trim(email))=lower(trim(coalesce(auth.jwt()->>'email',''))) AND active LIMIT 1;
  IF jid IS NULL AND NOT public.has_role(auth.uid(),'admin') THEN
    RETURN jsonb_build_object('authorized', false);
  END IF;
  RETURN jsonb_build_object('authorized', true,
    'judges', (SELECT count(*) FROM public.panel_judges WHERE active),
    'items', coalesce((
      SELECT jsonb_agg(jsonb_build_object('team_id', x.team_id, 'round', x.round, 'judges', x.names, 'count', x.n))
      FROM (
        SELECT s.team_id, s.round, count(DISTINCT s.judge_id) n,
               jsonb_agg(DISTINCT pj.name) names
        FROM public.judge_scores s JOIN public.panel_judges pj ON pj.id=s.judge_id
        WHERE s.status='submitted'
        GROUP BY s.team_id, s.round
      ) x), '[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.judge_shared_progress() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.judge_shared_progress() TO authenticated;