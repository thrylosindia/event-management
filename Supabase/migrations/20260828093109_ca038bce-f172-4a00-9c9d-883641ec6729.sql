-- 1. Private per-team result link token -------------------------------------
ALTER TABLE public.teams ADD COLUMN IF NOT EXISTS result_token text;

CREATE OR REPLACE FUNCTION public.gen_result_token()
RETURNS text LANGUAGE sql VOLATILE AS $$
  SELECT encode(gen_random_bytes(12), 'hex');
$$;

UPDATE public.teams SET result_token = public.gen_result_token() WHERE result_token IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_teams_result_token ON public.teams(result_token);

CREATE OR REPLACE FUNCTION public.ensure_result_tokens()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE n int;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
  END IF;
  UPDATE public.teams SET result_token = public.gen_result_token() WHERE result_token IS NULL;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN jsonb_build_object('success', true, 'created', n);
END;
$$;

-- 2. Public detailed result by token ----------------------------------------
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
    RETURN jsonb_build_object('success', false, 'released', false,
      'error', 'Results have not been published yet.');
  END IF;

  SELECT COALESCE(t.marks, COALESCE((SELECT SUM(e.marks) FROM public.team_evaluations e WHERE e.team_id = t.team_id), 0))
    INTO v_total;
  SELECT COALESCE(SUM(c.max_marks), 0) INTO v_max FROM public.evaluation_criteria c WHERE c.active;

  SELECT count(*) INTO v_count FROM public.teams x WHERE x.marks IS NOT NULL;
  SELECT count(*) + 1 INTO v_rank FROM public.teams x WHERE COALESCE(x.marks, -1) > COALESCE(t.marks, -1);

  RETURN jsonb_build_object(
    'success', true,
    'released', true,
    'team_id', t.team_id,
    'team_name', t.team_name,
    'team_leader', t.team_leader,
    'team_logo_url', t.team_logo_url,
    'is_finalist', COALESCE(t.is_finalist, false),
    'is_winner', COALESCE(t.is_winner, false),
    'winner_rank', t.winner_rank,
    'room_number', t.room_number,
    'total', v_total,
    'max_total', v_max,
    'rank', CASE WHEN t.marks IS NULL THEN NULL ELSE v_rank END,
    'ranked_of', v_count,
    'members', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('member_id', m.member_id, 'name', m.member_name) ORDER BY m.member_index)
      FROM public.member_credentials m WHERE m.team_id = t.team_id), '[]'::jsonb),
    'submission', (
      SELECT jsonb_build_object('file_name', s.file_name, 'submitted_at', s.uploaded_at)
      FROM public.team_submissions s WHERE s.team_id = t.team_id AND s.status = 'submitted' LIMIT 1),
    'criteria', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'name', c.name, 'description', c.description, 'max_marks', c.max_marks,
        'marks', e.marks, 'remarks', e.remarks) ORDER BY c.display_order)
      FROM public.evaluation_criteria c
      LEFT JOIN public.team_evaluations e ON e.criterion_id = c.id AND e.team_id = t.team_id
      WHERE c.active), '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.team_result_by_token(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.team_result_by_token(text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.ensure_result_tokens() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ensure_result_tokens() TO authenticated, service_role;

-- 3. Participant code format: TEAMID + 3 alphanumeric ------------------------
CREATE OR REPLACE FUNCTION public.gen_member_suffix()
RETURNS text LANGUAGE plpgsql VOLATILE SET search_path TO 'public' AS $$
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
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  r record;
  cand text;
  changed int := 0;
  pairs jsonb := '[]'::jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
  END IF;

  FOR r IN SELECT * FROM public.member_credentials WHERE member_id !~ '^[A-Z0-9]+$' LOOP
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

REVOKE ALL ON FUNCTION public.normalize_member_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.normalize_member_ids() TO authenticated, service_role;