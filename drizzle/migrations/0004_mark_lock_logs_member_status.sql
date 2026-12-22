CREATE OR REPLACE FUNCTION public.log_mark_lock() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE actor text := nullif(auth.jwt()->>'email','');
BEGIN
  IF TG_TABLE_NAME = 'judge_scores' THEN
    IF NEW.status = 'submitted' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'submitted') THEN
      INSERT INTO admin_activity_log(actor_email, table_name, operation, row_key, old_data, new_data)
      VALUES (coalesce(actor,'judge'), 'judge_scores', 'LOCK', NEW.team_id, NULL,
        jsonb_build_object('round', NEW.round, 'criterion_id', NEW.criterion_id, 'marks', NEW.marks, 'judge_id', NEW.judge_id));
    END IF;
  ELSE
    INSERT INTO admin_activity_log(actor_email, table_name, operation, row_key, old_data, new_data)
    VALUES (coalesce(actor, NEW.evaluated_by, 'evaluator'), 'team_evaluations', CASE WHEN TG_OP='INSERT' THEN 'LOCK' ELSE 'UPDATE' END, NEW.team_id,
      CASE WHEN TG_OP='UPDATE' THEN jsonb_build_object('marks', OLD.marks) END,
      jsonb_build_object('criterion_id', NEW.criterion_id, 'marks', NEW.marks));
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_log_judge_lock ON public.judge_scores;
CREATE TRIGGER trg_log_judge_lock AFTER INSERT OR UPDATE ON public.judge_scores FOR EACH ROW EXECUTE FUNCTION public.log_mark_lock();
DROP TRIGGER IF EXISTS trg_log_eval_lock ON public.team_evaluations;
CREATE TRIGGER trg_log_eval_lock AFTER INSERT OR UPDATE ON public.team_evaluations FOR EACH ROW EXECUTE FUNCTION public.log_mark_lock();
DROP TRIGGER IF EXISTS trg_log_site_settings ON public.site_settings;
CREATE TRIGGER trg_log_site_settings AFTER INSERT OR UPDATE OR DELETE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION public.log_admin_activity();
DROP TRIGGER IF EXISTS trg_log_feature_flags ON public.feature_flags;
CREATE TRIGGER trg_log_feature_flags AFTER INSERT OR UPDATE OR DELETE ON public.feature_flags FOR EACH ROW EXECUTE FUNCTION public.log_admin_activity();

CREATE OR REPLACE FUNCTION public.member_team_status(_member_id text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE m record; t record; sub record; chg jsonb;
BEGIN
  SELECT * INTO m FROM member_credentials WHERE upper(member_id) = upper(trim(_member_id)) LIMIT 1;
  IF NOT FOUND THEN RETURN jsonb_build_object('found', false); END IF;
  SELECT * INTO t FROM teams WHERE team_id = m.team_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('found', false); END IF;
  SELECT status, file_name, uploaded_at, version INTO sub FROM team_submissions WHERE team_id = t.team_id ORDER BY uploaded_at DESC LIMIT 1;
  SELECT coalesce(jsonb_agg(jsonb_build_object('status', status, 'created_at', created_at, 'reviewed_at', reviewed_at,
          'review_note', review_note, 'member_count', member_count, 'amount_due', amount_due) ORDER BY created_at DESC), '[]'::jsonb)
    INTO chg FROM team_member_change_requests WHERE team_id = t.team_id;
  RETURN jsonb_build_object(
    'found', true,
    'me', jsonb_build_object('member_id', m.member_id, 'name', m.member_name, 'photo_url', m.member_photo_url,
        'card_url', m.card_url, 'certificate_url', CASE WHEN m.certificate_issued_at IS NOT NULL THEN m.certificate_url END, 'is_leader', m.member_index = 0),
    'team_id', t.team_id, 'team_name', t.team_name, 'team_leader', t.team_leader, 'team_logo_url', t.team_logo_url,
    'members', coalesce(t.public_member_details, '[]'::jsonb), 'registered_at', t.created_at,
    'payment_status', t.payment_status, 'payment_amount', t.payment_amount, 'payment_transaction_id', t.payment_transaction_id,
    'payment_reviewed_at', t.payment_reviewed_at, 'payment_note', t.payment_note,
    'receipt_token', CASE WHEN t.payment_status = 'approved' THEN t.receipt_token END,
    'receipt_no', CASE WHEN t.payment_status = 'approved' THEN t.receipt_no END,
    'is_finalist', coalesce(t.is_finalist, false), 'room_number', t.room_number,
    'room_slot', CASE WHEN t.room_number IS NOT NULL THEN public.room_slot(t.room_number) END,
    'result_token', CASE WHEN public.results_released() THEN t.result_token END,
    'submission', CASE WHEN sub IS NULL THEN NULL ELSE jsonb_build_object('status', sub.status, 'file_name', sub.file_name, 'uploaded_at', sub.uploaded_at, 'version', sub.version) END,
    'change_requests', chg);
END $$;
REVOKE ALL ON FUNCTION public.member_team_status(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.member_team_status(text) TO service_role;
REVOKE EXECUTE ON FUNCTION public.team_status_lookup(text, text) FROM PUBLIC, anon, authenticated;