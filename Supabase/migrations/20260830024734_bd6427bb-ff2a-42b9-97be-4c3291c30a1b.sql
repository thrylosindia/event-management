ALTER TABLE public.evaluation_criteria ADD COLUMN IF NOT EXISTS round integer NOT NULL DEFAULT 1;
CREATE INDEX IF NOT EXISTS idx_evaluation_criteria_round ON public.evaluation_criteria(round, display_order);

CREATE OR REPLACE FUNCTION public.round_released(_round integer)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT COALESCE(
    (SELECT (value->'rounds'->>_round::text)::boolean FROM public.site_settings WHERE key = 'results'),
    false)
  OR public.results_released();
$$;

CREATE OR REPLACE FUNCTION public.released_rounds()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT COALESCE(jsonb_agg(DISTINCT r ORDER BY r), '[]'::jsonb)
  FROM (SELECT DISTINCT c.round AS r FROM public.evaluation_criteria c WHERE c.active) s
  WHERE public.round_released(s.r);
$$;

CREATE OR REPLACE FUNCTION public.set_round_released(_round integer, _released boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v jsonb; op text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
  END IF;
  SELECT email INTO op FROM auth.users WHERE id = auth.uid();

  INSERT INTO public.site_settings (key, value)
  VALUES ('results', jsonb_build_object('released', false,
            'rounds', jsonb_build_object(_round::text, _released)))
  ON CONFLICT (key) DO UPDATE SET
    value = jsonb_set(
      CASE WHEN public.site_settings.value ? 'rounds' THEN public.site_settings.value
           ELSE public.site_settings.value || jsonb_build_object('rounds', '{}'::jsonb) END,
      ARRAY['rounds', _round::text], to_jsonb(_released), true),
    updated_at = now()
  RETURNING value INTO v;

  INSERT INTO public.staff_audit (staff_email, staff_name, action, details)
  VALUES (COALESCE(op, 'unknown'), 'coordinator', 'set_round_released',
          jsonb_build_object('round', _round, 'released', _released));

  RETURN jsonb_build_object('success', true, 'value', v);
END;
$$;

CREATE OR REPLACE FUNCTION public.team_result_by_token(_token text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  t public.teams%ROWTYPE;
  v_rounds jsonb;
  v_total numeric;
  v_max numeric;
  v_rank int;
  v_count int;
  v_final boolean;
BEGIN
  IF _token IS NULL OR length(trim(_token)) < 8 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid result link');
  END IF;
  SELECT * INTO t FROM public.teams WHERE result_token = trim(_token);
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'This result link is not valid.');
  END IF;

  v_final := public.results_released();

  SELECT COALESCE(jsonb_agg(x ORDER BY (x->>'round')::int), '[]'::jsonb) INTO v_rounds
  FROM (
    SELECT jsonb_build_object(
      'round', c.round,
      'total', COALESCE(SUM(e.marks), 0),
      'max_total', COALESCE(SUM(c.max_marks), 0),
      'criteria', jsonb_agg(jsonb_build_object(
          'name', c.name, 'description', c.description,
          'max_marks', c.max_marks, 'marks', e.marks, 'remarks', e.remarks)
          ORDER BY c.display_order)
    ) AS x
    FROM public.evaluation_criteria c
    LEFT JOIN public.team_evaluations e ON e.criterion_id = c.id AND e.team_id = t.team_id
    WHERE c.active AND public.round_released(c.round)
    GROUP BY c.round
  ) s;

  IF jsonb_array_length(v_rounds) = 0 THEN
    RETURN jsonb_build_object('success', false, 'released', false,
      'error', 'Results have not been published yet.');
  END IF;

  SELECT COALESCE(SUM((r->>'total')::numeric), 0), COALESCE(SUM((r->>'max_total')::numeric), 0)
    INTO v_total, v_max FROM jsonb_array_elements(v_rounds) r;

  SELECT count(*) INTO v_count FROM public.teams x WHERE x.marks IS NOT NULL;
  SELECT count(*) + 1 INTO v_rank FROM public.teams x WHERE COALESCE(x.marks, -1) > COALESCE(t.marks, -1);

  RETURN jsonb_build_object(
    'success', true, 'released', true, 'is_final', v_final,
    'team_id', t.team_id, 'team_name', t.team_name,
    'team_leader', t.team_leader, 'team_logo_url', t.team_logo_url,
    'is_finalist', COALESCE(t.is_finalist, false), 'is_winner', COALESCE(t.is_winner, false),
    'winner_rank', t.winner_rank, 'room_number', t.room_number, 'grade', t.result_grade,
    'total', v_total, 'max_total', v_max,
    'rounds', v_rounds,
    'rank', CASE WHEN t.marks IS NULL THEN NULL ELSE v_rank END, 'ranked_of', v_count,
    'members', COALESCE((SELECT jsonb_agg(jsonb_build_object('member_id', m.member_id, 'name', m.member_name) ORDER BY m.member_index) FROM public.member_credentials m WHERE m.team_id = t.team_id), '[]'::jsonb),
    'submission', (SELECT jsonb_build_object('file_name', s.file_name, 'submitted_at', s.uploaded_at) FROM public.team_submissions s WHERE s.team_id = t.team_id AND s.status = 'submitted' LIMIT 1),
    'criteria', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'round', c.round, 'name', c.name, 'description', c.description,
        'max_marks', c.max_marks, 'marks', e.marks, 'remarks', e.remarks) ORDER BY c.round, c.display_order)
      FROM public.evaluation_criteria c
      LEFT JOIN public.team_evaluations e ON e.criterion_id = c.id AND e.team_id = t.team_id
      WHERE c.active AND public.round_released(c.round)), '[]'::jsonb)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.public_team_marks(_team_id text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  t public.teams%ROWTYPE;
  v_rounds jsonb;
BEGIN
  SELECT * INTO t FROM public.teams WHERE team_id = upper(trim(_team_id));
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unknown team');
  END IF;

  SELECT COALESCE(jsonb_agg(x ORDER BY (x->>'round')::int), '[]'::jsonb) INTO v_rounds
  FROM (
    SELECT jsonb_build_object(
      'round', c.round,
      'total', COALESCE(SUM(e.marks), 0),
      'max_total', COALESCE(SUM(c.max_marks), 0),
      'criteria', jsonb_agg(jsonb_build_object(
          'name', c.name, 'max_marks', c.max_marks, 'marks', e.marks, 'remarks', e.remarks)
          ORDER BY c.display_order)
    ) AS x
    FROM public.evaluation_criteria c
    LEFT JOIN public.team_evaluations e ON e.criterion_id = c.id AND e.team_id = t.team_id
    WHERE c.active AND public.round_released(c.round)
    GROUP BY c.round
  ) s;

  IF jsonb_array_length(v_rounds) = 0 THEN
    RETURN jsonb_build_object('success', true, 'released', false);
  END IF;

  RETURN jsonb_build_object(
    'success', true, 'released', true, 'is_final', public.results_released(),
    'team_id', t.team_id, 'team_name', t.team_name,
    'rounds', v_rounds,
    'total', (SELECT COALESCE(SUM((r->>'total')::numeric), 0) FROM jsonb_array_elements(v_rounds) r),
    'max_total', (SELECT COALESCE(SUM((r->>'max_total')::numeric), 0) FROM jsonb_array_elements(v_rounds) r),
    'criteria', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'round', c.round, 'name', c.name, 'max_marks', c.max_marks,
        'marks', e.marks, 'remarks', e.remarks) ORDER BY c.round, c.display_order)
      FROM public.evaluation_criteria c
      LEFT JOIN public.team_evaluations e ON e.criterion_id = c.id AND e.team_id = t.team_id
      WHERE c.active AND public.round_released(c.round)), '[]'::jsonb));
END;
$$;

CREATE OR REPLACE FUNCTION public.review_member_change_request(_id uuid, _approve boolean, _note text DEFAULT NULL, _txn_verified boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  r public.team_member_change_requests%ROWTYPE;
  t public.teams%ROWTYPE;
  el jsonb;
  md jsonb;
  arr text[];
  outn text;
  newname text;
  applied int := 0;
  op text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
  END IF;

  SELECT email INTO op FROM auth.users WHERE id = auth.uid();

  SELECT * INTO r FROM public.team_member_change_requests WHERE id = _id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Request not found');
  END IF;
  IF r.status <> 'pending' THEN
    RETURN jsonb_build_object('success', false, 'error', 'This request has already been reviewed');
  END IF;

  IF NOT COALESCE(_approve, false) THEN
    UPDATE public.team_member_change_requests
       SET status = 'rejected', review_note = _note, reviewed_by = op, reviewed_at = now()
     WHERE id = r.id;
    INSERT INTO public.staff_audit (staff_email, staff_name, action, details)
    VALUES (COALESCE(op, 'unknown'), 'coordinator', 'member_change_rejected',
            jsonb_build_object('request_id', r.id, 'team_id', r.team_id));
    RETURN jsonb_build_object('success', true, 'status', 'rejected', 'team_id', r.team_id,
      'team_name', r.team_name, 'leader_email', r.leader_email, 'applied', 0);
  END IF;

  IF NOT COALESCE(_txn_verified, false) THEN
    RETURN jsonb_build_object('success', false,
      'error', 'Confirm the payment transaction ID before approving');
  END IF;

  SELECT * INTO t FROM public.teams WHERE team_id = r.team_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Team no longer exists');
  END IF;

  md := COALESCE(t.member_details, '[]'::jsonb);
  IF jsonb_typeof(md) <> 'array' THEN md := '[]'::jsonb; END IF;
  arr := COALESCE(t.team_members, ARRAY[]::text[]);

  FOR el IN SELECT value FROM jsonb_array_elements(r.changes) LOOP
    outn := trim(COALESCE(el->>'outgoing', ''));
    newname := trim(COALESCE(el->>'incoming_name', ''));
    CONTINUE WHEN outn = '' OR newname = '';

    UPDATE public.member_credentials
       SET member_name = newname,
           member_email = COALESCE(NULLIF(trim(COALESCE(el->>'incoming_email', '')), ''), member_email),
           certificate_url = NULL,
           certificate_telegram_file_id = NULL,
           certificate_issued_at = NULL
     WHERE team_id = r.team_id AND lower(member_name) = lower(outn);

    SELECT COALESCE(jsonb_agg(
             CASE WHEN lower(COALESCE(e->>'name', '')) = lower(outn)
                  THEN e || jsonb_strip_nulls(jsonb_build_object(
                        'name', newname,
                        'roll', NULLIF(trim(COALESCE(el->>'incoming_roll', '')), ''),
                        'course', NULLIF(trim(COALESCE(el->>'incoming_course', '')), ''),
                        'email', NULLIF(trim(COALESCE(el->>'incoming_email', '')), '')))
                  ELSE e END ORDER BY ord), '[]'::jsonb)
      INTO md
      FROM jsonb_array_elements(md) WITH ORDINALITY AS q(e, ord);

    arr := array_replace(arr, outn, newname);
    applied := applied + 1;
  END LOOP;

  UPDATE public.teams SET member_details = md, team_members = arr WHERE team_id = r.team_id;

  UPDATE public.team_member_change_requests
     SET status = 'approved', review_note = _note, reviewed_by = op, reviewed_at = now()
   WHERE id = r.id;

  INSERT INTO public.staff_audit (staff_email, staff_name, action, details)
  VALUES (COALESCE(op, 'unknown'), 'coordinator', 'member_change_approved',
          jsonb_build_object('request_id', r.id, 'team_id', r.team_id,
                             'applied', applied, 'transaction_id', r.transaction_id));

  RETURN jsonb_build_object('success', true, 'status', 'approved', 'applied', applied,
    'team_id', r.team_id, 'team_name', r.team_name, 'leader_email', r.leader_email,
    'changes', r.changes);
END;
$$;