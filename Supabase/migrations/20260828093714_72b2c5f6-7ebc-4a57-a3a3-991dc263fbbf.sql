CREATE OR REPLACE FUNCTION public.gen_result_token()
RETURNS text LANGUAGE sql VOLATILE SET search_path TO 'public', 'extensions' AS $$
  SELECT encode(gen_random_bytes(12), 'hex');
$$;

CREATE OR REPLACE FUNCTION public.sync_team_total_marks()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  tid text := COALESCE(NEW.team_id, OLD.team_id);
BEGIN
  UPDATE public.teams t
     SET marks = (SELECT ROUND(COALESCE(SUM(e.marks), 0))::int
                    FROM public.team_evaluations e WHERE e.team_id = tid)
   WHERE t.team_id = tid;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_team_total_marks ON public.team_evaluations;
CREATE TRIGGER trg_sync_team_total_marks
AFTER INSERT OR UPDATE OR DELETE ON public.team_evaluations
FOR EACH ROW EXECUTE FUNCTION public.sync_team_total_marks();

-- Backfill totals for teams that already have evaluations recorded.
UPDATE public.teams t
   SET marks = s.total
  FROM (SELECT team_id, ROUND(SUM(marks))::int AS total
          FROM public.team_evaluations GROUP BY team_id) s
 WHERE s.team_id = t.team_id AND t.marks IS DISTINCT FROM s.total;