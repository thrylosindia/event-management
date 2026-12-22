CREATE OR REPLACE FUNCTION public.member_team_status(_member_id text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE m record; t record; sub record; chg jsonb; lead_idx int;
BEGIN
  SELECT * INTO m FROM member_credentials WHERE upper(member_id) = upper(trim(_member_id)) LIMIT 1;
  IF NOT FOUND THEN RETURN jsonb_build_object('found', false); END IF;
  SELECT * INTO t FROM teams WHERE team_id = m.team_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('found', false); END IF;
  SELECT min(member_index) INTO lead_idx FROM member_credentials WHERE team_id = m.team_id;
  SELECT status, file_name, uploaded_at, version INTO sub FROM team_submissions WHERE team_id = t.team_id ORDER BY uploaded_at DESC LIMIT 1;
  SELECT coalesce(jsonb_agg(jsonb_build_object('status', status, 'created_at', created_at, 'reviewed_at', reviewed_at,
          'review_note', review_note, 'member_count', member_count, 'amount_due', amount_due) ORDER BY created_at DESC), '[]'::jsonb)
    INTO chg FROM team_member_change_requests WHERE team_id = t.team_id;
  RETURN jsonb_build_object(
    'found', true,
    'me', jsonb_build_object('member_id', m.member_id, 'name', m.member_name, 'photo_url', m.member_photo_url,
        'card_url', m.card_url, 'certificate_url', CASE WHEN m.certificate_issued_at IS NOT NULL THEN m.certificate_url END, 'is_leader', m.member_index = lead_idx),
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