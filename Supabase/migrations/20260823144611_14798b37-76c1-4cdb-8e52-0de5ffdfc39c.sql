-- 1. Extend team_submissions with full verification + audit metadata
ALTER TABLE public.team_submissions
  ADD COLUMN IF NOT EXISTS team_name text,
  ADD COLUMN IF NOT EXISTS file_size bigint,
  ADD COLUMN IF NOT EXISTS file_type text,
  ADD COLUMN IF NOT EXISTS file_sha256 text,
  ADD COLUMN IF NOT EXISTS telegram_chat_id text,
  ADD COLUMN IF NOT EXISTS telegram_message_id bigint,
  ADD COLUMN IF NOT EXISTS telegram_file_id text,
  ADD COLUMN IF NOT EXISTS telegram_file_unique_id text,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'submitted',
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS idempotency_key text,
  ADD COLUMN IF NOT EXISTS error text,
  ADD COLUMN IF NOT EXISTS started_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.team_submissions ALTER COLUMN file_url DROP NOT NULL;

DROP TRIGGER IF EXISTS trg_team_submissions_updated_at ON public.team_submissions;
CREATE TRIGGER trg_team_submissions_updated_at
  BEFORE UPDATE ON public.team_submissions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2. One live (in-progress or completed) submission per team; failed retries allowed
DROP INDEX IF EXISTS public.uq_team_submissions_team_id;
CREATE UNIQUE INDEX IF NOT EXISTS uq_team_submissions_live
  ON public.team_submissions (team_id) WHERE status <> 'failed';
CREATE UNIQUE INDEX IF NOT EXISTS uq_team_submissions_idem
  ON public.team_submissions (idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_team_submissions_status ON public.team_submissions (status);
CREATE INDEX IF NOT EXISTS idx_team_submissions_tg_file ON public.team_submissions (telegram_file_id);

-- 3. Submission window (server-authoritative deadline)
INSERT INTO public.site_settings (key, value)
VALUES ('submissions', jsonb_build_object(
  'open', true,
  'deadline', NULL,
  'grace_seconds', 900,
  'closed_message', 'Submissions are currently closed.'))
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.submission_window()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'open', COALESCE((value->>'open')::boolean, true),
    'deadline', value->>'deadline',
    'closed_message', COALESCE(value->>'closed_message', 'Submissions are currently closed.'),
    'server_time', to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  FROM public.site_settings WHERE key = 'submissions';
$$;

CREATE OR REPLACE FUNCTION public.set_submission_window(_open boolean, _deadline timestamptz DEFAULT NULL, _message text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
  END IF;
  INSERT INTO public.site_settings (key, value)
  VALUES ('submissions', jsonb_build_object('open', _open, 'deadline',
      CASE WHEN _deadline IS NULL THEN NULL ELSE to_char(_deadline AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') END,
      'grace_seconds', 900,
      'closed_message', COALESCE(_message, 'Submissions are currently closed.')))
  ON CONFLICT (key) DO UPDATE SET value = jsonb_build_object(
      'open', _open,
      'deadline', CASE WHEN _deadline IS NULL THEN NULL ELSE to_char(_deadline AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') END,
      'grace_seconds', COALESCE((public.site_settings.value->>'grace_seconds')::int, 900),
      'closed_message', COALESCE(_message, public.site_settings.value->>'closed_message', 'Submissions are currently closed.')),
    updated_at = now()
  RETURNING value INTO v;
  RETURN jsonb_build_object('success', true, 'value', v);
END;
$$;

-- 4. Begin a submission: credential check + server-side deadline + idempotent claim
CREATE OR REPLACE FUNCTION public.begin_team_submission(
  p_team_id text, p_passcode text, p_file_name text, p_file_size bigint,
  p_file_type text, p_sha256 text, p_idempotency_key text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t public.teams%ROWTYPE;
  s public.team_submissions%ROWTYPE;
  cfg jsonb;
  v_open boolean;
  v_deadline timestamptz;
BEGIN
  SELECT * INTO t FROM public.teams
   WHERE team_id = upper(trim(p_team_id)) AND passcode = trim(p_passcode);
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'auth', 'error', 'Invalid Team ID or Password');
  END IF;

  IF p_file_size IS NULL OR p_file_size <= 0 OR p_file_size > 5 * 1024 * 1024 THEN
    RETURN jsonb_build_object('success', false, 'code', 'size', 'error', 'File must be 5 MB or smaller');
  END IF;

  SELECT value INTO cfg FROM public.site_settings WHERE key = 'submissions';
  v_open := COALESCE((cfg->>'open')::boolean, true);
  v_deadline := NULLIF(cfg->>'deadline', '')::timestamptz;
  IF NOT v_open THEN
    RETURN jsonb_build_object('success', false, 'code', 'closed',
      'error', COALESCE(cfg->>'closed_message', 'Submissions are currently closed.'));
  END IF;
  IF v_deadline IS NOT NULL AND now() > v_deadline THEN
    RETURN jsonb_build_object('success', false, 'code', 'late', 'error', 'The submission deadline has passed.');
  END IF;

  -- Idempotent replay of the exact same client attempt
  IF p_idempotency_key IS NOT NULL THEN
    SELECT * INTO s FROM public.team_submissions
     WHERE idempotency_key = p_idempotency_key AND team_id = t.team_id;
    IF FOUND THEN
      RETURN jsonb_build_object('success', true, 'submission_id', s.id, 'team_id', t.team_id,
        'team_name', t.team_name, 'status', s.status, 'resumed', true,
        'already_submitted', s.status = 'submitted');
    END IF;
  END IF;

  -- Existing live record for the team
  SELECT * INTO s FROM public.team_submissions
   WHERE team_id = t.team_id AND status <> 'failed' FOR UPDATE;
  IF FOUND THEN
    IF s.status = 'submitted' THEN
      RETURN jsonb_build_object('success', false, 'code', 'duplicate', 'already_submitted', true,
        'submission_id', s.id, 'error', 'This team has already submitted. Only one submission per team is allowed.');
    END IF;
    -- Stale in-progress attempt (>10 min) can be reclaimed by the same team
    IF s.status = 'uploading' AND s.started_at < now() - interval '10 minutes' THEN
      UPDATE public.team_submissions
         SET file_name = p_file_name, file_size = p_file_size, file_type = p_file_type,
             file_sha256 = p_sha256, idempotency_key = p_idempotency_key,
             started_at = now(), version = s.version + 1, error = NULL
       WHERE id = s.id RETURNING * INTO s;
      RETURN jsonb_build_object('success', true, 'submission_id', s.id, 'team_id', t.team_id,
        'team_name', t.team_name, 'status', 'uploading', 'resumed', true);
    END IF;
    RETURN jsonb_build_object('success', false, 'code', 'in_progress',
      'submission_id', s.id, 'error', 'An upload for this team is already in progress.');
  END IF;

  INSERT INTO public.team_submissions
    (team_id, team_name, file_name, file_size, file_type, file_sha256, status, idempotency_key, started_at)
  VALUES (t.team_id, t.team_name, p_file_name, p_file_size, p_file_type, p_sha256, 'uploading', p_idempotency_key, now())
  RETURNING * INTO s;

  RETURN jsonb_build_object('success', true, 'submission_id', s.id, 'team_id', t.team_id,
    'team_name', t.team_name, 'leader_email', t.leader_email, 'team_leader', t.team_leader,
    'status', 'uploading', 'resumed', false);
END;
$$;

-- 5. Finalize only after Telegram confirmed the complete upload
CREATE OR REPLACE FUNCTION public.finalize_team_submission(
  p_submission_id uuid, p_team_id text, p_file_url text,
  p_chat_id text, p_message_id bigint, p_file_id text, p_file_unique_id text,
  p_telegram_file_size bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  s public.team_submissions%ROWTYPE;
  t public.teams%ROWTYPE;
  cfg jsonb;
  v_deadline timestamptz;
  v_grace int;
BEGIN
  SELECT * INTO s FROM public.team_submissions
   WHERE id = p_submission_id AND team_id = upper(trim(p_team_id)) FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unknown submission for this team');
  END IF;
  IF s.status = 'submitted' THEN
    RETURN jsonb_build_object('success', true, 'idempotent', true, 'submission_id', s.id,
      'team_id', s.team_id, 'team_name', s.team_name);
  END IF;
  IF p_file_id IS NULL OR p_message_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Missing Telegram identifiers');
  END IF;
  IF s.file_size IS NOT NULL AND p_telegram_file_size IS NOT NULL
     AND s.file_size <> p_telegram_file_size THEN
    RETURN jsonb_build_object('success', false, 'error', 'Stored file size does not match the uploaded file');
  END IF;

  -- Deadline: the attempt must have STARTED before the deadline and finish within grace
  SELECT value INTO cfg FROM public.site_settings WHERE key = 'submissions';
  v_deadline := NULLIF(cfg->>'deadline', '')::timestamptz;
  v_grace := COALESCE((cfg->>'grace_seconds')::int, 900);
  IF v_deadline IS NOT NULL AND (s.started_at > v_deadline OR now() > v_deadline + make_interval(secs => v_grace)) THEN
    UPDATE public.team_submissions SET status = 'failed', error = 'late' WHERE id = s.id;
    RETURN jsonb_build_object('success', false, 'code', 'late', 'error', 'The submission deadline has passed.');
  END IF;

  UPDATE public.team_submissions
     SET file_url = p_file_url, telegram_chat_id = p_chat_id, telegram_message_id = p_message_id,
         telegram_file_id = p_file_id, telegram_file_unique_id = p_file_unique_id,
         status = 'submitted', error = NULL, uploaded_at = now()
   WHERE id = s.id RETURNING * INTO s;

  SELECT * INTO t FROM public.teams WHERE team_id = s.team_id;

  RETURN jsonb_build_object('success', true, 'submission_id', s.id, 'team_id', s.team_id,
    'team_name', s.team_name, 'leader_email', t.leader_email, 'team_leader', t.team_leader,
    'file_name', s.file_name, 'uploaded_at', s.uploaded_at);
END;
$$;

CREATE OR REPLACE FUNCTION public.fail_team_submission(p_submission_id uuid, p_team_id text, p_error text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.team_submissions
     SET status = 'failed', error = left(COALESCE(p_error, 'upload failed'), 500)
   WHERE id = p_submission_id AND team_id = upper(trim(p_team_id)) AND status = 'uploading';
  RETURN jsonb_build_object('success', true);
END;
$$;

-- 6. Status lookup counts only completed submissions
CREATE OR REPLACE FUNCTION public.team_submission_status(p_team_id text, p_passcode text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t public.teams%ROWTYPE;
  s public.team_submissions%ROWTYPE;
  cfg jsonb;
BEGIN
  SELECT * INTO t FROM public.teams
   WHERE team_id = upper(trim(p_team_id)) AND passcode = trim(p_passcode);
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid Team ID or Password');
  END IF;
  SELECT * INTO s FROM public.team_submissions
   WHERE team_id = t.team_id AND status = 'submitted';
  SELECT value INTO cfg FROM public.site_settings WHERE key = 'submissions';
  RETURN jsonb_build_object('success', true, 'team_id', t.team_id, 'team_name', t.team_name,
    'leader_email', t.leader_email, 'team_leader', t.team_leader,
    'already_submitted', s.id IS NOT NULL, 'submitted_at', s.uploaded_at,
    'submitted_file', s.file_name,
    'window', jsonb_build_object(
      'open', COALESCE((cfg->>'open')::boolean, true),
      'deadline', cfg->>'deadline',
      'server_time', to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')));
END;
$$;

-- 7. Privilege lockdown: only the backend may create/finish submissions
REVOKE ALL ON FUNCTION public.begin_team_submission(text, text, text, bigint, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.begin_team_submission(text, text, text, bigint, text, text, text) TO service_role;
REVOKE ALL ON FUNCTION public.finalize_team_submission(uuid, text, text, text, bigint, text, text, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_team_submission(uuid, text, text, text, bigint, text, text, bigint) TO service_role;
REVOKE ALL ON FUNCTION public.fail_team_submission(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fail_team_submission(uuid, text, text) TO service_role;
REVOKE ALL ON FUNCTION public.submit_team_presentation(text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_team_presentation(text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.submission_window() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.team_submission_status(text, text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.set_submission_window(boolean, timestamptz, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_submission_window(boolean, timestamptz, text) TO authenticated, service_role;