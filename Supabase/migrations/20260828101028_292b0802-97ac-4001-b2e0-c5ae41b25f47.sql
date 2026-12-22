ALTER TABLE public.teams
  ADD COLUMN IF NOT EXISTS payment_transaction_id text,
  ADD COLUMN IF NOT EXISTS result_grade text;

CREATE OR REPLACE FUNCTION public.gen_member_suffix()
RETURNS text
LANGUAGE plpgsql
VOLATILE
SET search_path TO 'public'
AS $$
DECLARE
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  out text := '';
  i int;
BEGIN
  FOR i IN 1..3 LOOP
    out := out || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  END LOOP;
  RETURN out;
END;
$$;

CREATE OR REPLACE FUNCTION public.normalize_member_ids()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  r record;
  cand text;
  changed int := 0;
  pairs jsonb := '[]'::jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
  END IF;

  FOR r IN
    SELECT * FROM public.member_credentials
    WHERE member_id !~ ('^' || team_id || '[A-Z2-9]{3}$')
    ORDER BY created_at, id
  LOOP
    LOOP
      cand := upper(r.team_id) || public.gen_member_suffix();
      EXIT WHEN NOT EXISTS (SELECT 1 FROM public.member_credentials WHERE member_id = cand);
    END LOOP;
    UPDATE public.attendance_records SET member_id = cand WHERE member_id = r.member_id;
    UPDATE public.member_credentials SET member_id = cand WHERE id = r.id;
    changed := changed + 1;
    pairs := pairs || jsonb_build_object('old', r.member_id, 'new', cand);
  END LOOP;

  RETURN jsonb_build_object('success', true, 'changed', changed, 'pairs', pairs);
END;
$$;

DO $$
DECLARE
  r record;
  cand text;
BEGIN
  FOR r IN
    SELECT * FROM public.member_credentials
    WHERE member_id !~ ('^' || team_id || '[A-Z2-9]{3}$')
    ORDER BY created_at, id
  LOOP
    LOOP
      cand := upper(r.team_id) || public.gen_member_suffix();
      EXIT WHEN NOT EXISTS (SELECT 1 FROM public.member_credentials WHERE member_id = cand);
    END LOOP;
    UPDATE public.attendance_records SET member_id = cand WHERE member_id = r.member_id;
    UPDATE public.member_credentials SET member_id = cand WHERE id = r.id;
  END LOOP;
END;
$$;

ALTER TABLE public.member_credentials
  DROP CONSTRAINT IF EXISTS member_credentials_member_id_format;
ALTER TABLE public.member_credentials
  ADD CONSTRAINT member_credentials_member_id_format
  CHECK (member_id ~ ('^' || team_id || '[A-Z2-9]{3}$'));

CREATE OR REPLACE FUNCTION public.assign_member_id()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  cand text;
BEGIN
  NEW.team_id := upper(trim(NEW.team_id));
  IF NEW.member_id IS NULL OR NEW.member_id !~ ('^' || NEW.team_id || '[A-Z2-9]{3}$') THEN
    LOOP
      cand := NEW.team_id || public.gen_member_suffix();
      EXIT WHEN NOT EXISTS (SELECT 1 FROM public.member_credentials WHERE member_id = cand);
    END LOOP;
    NEW.member_id := cand;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_assign_member_id ON public.member_credentials;
CREATE TRIGGER trg_assign_member_id
BEFORE INSERT ON public.member_credentials
FOR EACH ROW EXECUTE FUNCTION public.assign_member_id();

CREATE OR REPLACE FUNCTION public.backfill_result_totals_and_grades()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_evaluated int;
  v_updated int;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
  END IF;

  WITH totals AS (
    SELECT team_id, round(sum(marks))::int AS total
    FROM public.team_evaluations
    GROUP BY team_id
  )
  UPDATE public.teams t
     SET marks = totals.total
    FROM totals
   WHERE t.team_id = totals.team_id
     AND t.marks IS DISTINCT FROM totals.total;
  GET DIAGNOSTICS v_updated = ROW_COUNT;

  WITH ranked AS (
    SELECT t.team_id,
           percent_rank() OVER (ORDER BY t.marks DESC, t.team_id) AS pct
    FROM public.teams t
    WHERE t.marks IS NOT NULL
      AND EXISTS (SELECT 1 FROM public.team_evaluations e WHERE e.team_id = t.team_id)
  ), graded AS (
    SELECT team_id,
      CASE
        WHEN pct < 0.10 THEN 'A+'
        WHEN pct < 0.25 THEN 'A'
        WHEN pct < 0.50 THEN 'B'
        WHEN pct < 0.75 THEN 'C'
        WHEN pct < 0.90 THEN 'D'
        ELSE 'F'
      END AS grade
    FROM ranked
  )
  UPDATE public.teams t
     SET result_grade = graded.grade
    FROM graded
   WHERE t.team_id = graded.team_id
     AND t.result_grade IS DISTINCT FROM graded.grade;

  UPDATE public.teams t
     SET result_grade = NULL
   WHERE NOT EXISTS (SELECT 1 FROM public.team_evaluations e WHERE e.team_id = t.team_id)
     AND result_grade IS NOT NULL;

  SELECT count(DISTINCT team_id) INTO v_evaluated FROM public.team_evaluations;
  RETURN jsonb_build_object('success', true, 'evaluated_teams', v_evaluated, 'totals_repaired', v_updated);
END;
$$;

CREATE OR REPLACE FUNCTION public.results_publish_health()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_released boolean;
  v_evaluated int;
  v_synced int;
  v_mismatched int;
  v_tokens int;
  v_public_visible int;
  v_graded int;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
  END IF;

  v_released := public.results_released();
  WITH totals AS (
    SELECT team_id, round(sum(marks))::int AS total
    FROM public.team_evaluations GROUP BY team_id
  )
  SELECT count(*),
         count(*) FILTER (WHERE t.marks IS NOT DISTINCT FROM totals.total),
         count(*) FILTER (WHERE t.marks IS DISTINCT FROM totals.total),
         count(*) FILTER (WHERE t.result_token IS NOT NULL),
         count(*) FILTER (WHERE t.result_grade IS NOT NULL)
    INTO v_evaluated, v_synced, v_mismatched, v_tokens, v_graded
    FROM totals JOIN public.teams t USING (team_id);

  SELECT count(*) INTO v_public_visible
    FROM public.public_teams
   WHERE marks IS NOT NULL;

  RETURN jsonb_build_object(
    'success', true,
    'released', v_released,
    'evaluated_teams', v_evaluated,
    'synced_totals', v_synced,
    'mismatched_totals', v_mismatched,
    'graded_teams', v_graded,
    'teams_with_tokens', v_tokens,
    'public_visible_teams', v_public_visible,
    'healthy', v_released AND v_evaluated = v_synced AND v_mismatched = 0
               AND v_evaluated = v_tokens AND v_evaluated = v_public_visible
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.team_result_by_token(_token text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  t public.teams%ROWTYPE;
  v_total numeric;
  v_max numeric;
  v_rank int;
  v_count int;
BEGIN
  IF _token IS NULL OR length(trim(_token)) < 8 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid result link');
  END IF;
  SELECT * INTO t FROM public.teams WHERE result_token = trim(_token);
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'This result link is not valid.');
  END IF;
  IF NOT public.results_released() THEN
    RETURN jsonb_build_object('success', false, 'released', false, 'error', 'Results have not been published yet.');
  END IF;
  SELECT COALESCE(t.marks, COALESCE((SELECT SUM(e.marks) FROM public.team_evaluations e WHERE e.team_id = t.team_id), 0)) INTO v_total;
  SELECT COALESCE(SUM(c.max_marks), 0) INTO v_max FROM public.evaluation_criteria c WHERE c.active;
  SELECT count(*) INTO v_count FROM public.teams x WHERE x.marks IS NOT NULL;
  SELECT count(*) + 1 INTO v_rank FROM public.teams x WHERE COALESCE(x.marks, -1) > COALESCE(t.marks, -1);
  RETURN jsonb_build_object(
    'success', true, 'released', true, 'team_id', t.team_id, 'team_name', t.team_name,
    'team_leader', t.team_leader, 'team_logo_url', t.team_logo_url,
    'is_finalist', COALESCE(t.is_finalist, false), 'is_winner', COALESCE(t.is_winner, false),
    'winner_rank', t.winner_rank, 'room_number', t.room_number, 'grade', t.result_grade,
    'total', v_total, 'max_total', v_max,
    'rank', CASE WHEN t.marks IS NULL THEN NULL ELSE v_rank END, 'ranked_of', v_count,
    'members', COALESCE((SELECT jsonb_agg(jsonb_build_object('member_id', m.member_id, 'name', m.member_name) ORDER BY m.member_index) FROM public.member_credentials m WHERE m.team_id = t.team_id), '[]'::jsonb),
    'submission', (SELECT jsonb_build_object('file_name', s.file_name, 'submitted_at', s.uploaded_at) FROM public.team_submissions s WHERE s.team_id = t.team_id AND s.status = 'submitted' LIMIT 1),
    'criteria', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', c.name, 'description', c.description, 'max_marks', c.max_marks, 'marks', e.marks, 'remarks', e.remarks) ORDER BY c.display_order) FROM public.evaluation_criteria c LEFT JOIN public.team_evaluations e ON e.criterion_id = c.id AND e.team_id = t.team_id WHERE c.active), '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.backfill_result_totals_and_grades() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.backfill_result_totals_and_grades() TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.results_publish_health() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.results_publish_health() TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.normalize_member_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.normalize_member_ids() TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.team_result_by_token(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.team_result_by_token(text) TO anon, authenticated, service_role;