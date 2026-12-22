CREATE OR REPLACE FUNCTION public.team_status_lookup(_team_id text, _email text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE t record; sub record; chg jsonb;
BEGIN
  IF coalesce(trim(_team_id),'') = '' OR coalesce(trim(_email),'') = '' THEN
    RETURN jsonb_build_object('found', false);
  END IF;
  SELECT * INTO t FROM teams
   WHERE upper(team_id) = upper(trim(_team_id)) AND lower(leader_email) = lower(trim(_email)) LIMIT 1;
  IF NOT FOUND THEN RETURN jsonb_build_object('found', false); END IF;

  SELECT status, file_name, uploaded_at, version INTO sub FROM team_submissions
   WHERE team_id = t.team_id ORDER BY uploaded_at DESC LIMIT 1;

  SELECT coalesce(jsonb_agg(jsonb_build_object('status', status, 'created_at', created_at, 'reviewed_at', reviewed_at,
          'review_note', review_note, 'member_count', member_count, 'amount_due', amount_due) ORDER BY created_at DESC), '[]'::jsonb)
    INTO chg FROM team_member_change_requests WHERE team_id = t.team_id;

  RETURN jsonb_build_object(
    'found', true,
    'team_id', t.team_id, 'team_name', t.team_name, 'team_leader', t.team_leader,
    'team_logo_url', t.team_logo_url,
    'members', coalesce(t.public_member_details, '[]'::jsonb),
    'registered_at', t.created_at,
    'payment_status', t.payment_status, 'payment_amount', t.payment_amount,
    'payment_transaction_id', t.payment_transaction_id,
    'payment_reviewed_at', t.payment_reviewed_at, 'payment_note', t.payment_note,
    'receipt_token', CASE WHEN t.payment_status = 'approved' THEN t.receipt_token END,
    'receipt_no', CASE WHEN t.payment_status = 'approved' THEN t.receipt_no END,
    'is_finalist', coalesce(t.is_finalist, false), 'room_number', t.room_number,
    'submission', CASE WHEN sub IS NULL THEN NULL ELSE jsonb_build_object('status', sub.status, 'file_name', sub.file_name, 'uploaded_at', sub.uploaded_at, 'version', sub.version) END,
    'change_requests', chg
  );
END $$;
REVOKE ALL ON FUNCTION public.team_status_lookup(text, text) FROM public;
GRANT EXECUTE ON FUNCTION public.team_status_lookup(text, text) TO anon, authenticated;