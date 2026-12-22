CREATE OR REPLACE FUNCTION public.submit_member_change_request(p_team_id text, p_passcode text, p_changes jsonb, p_transaction_id text, p_consent boolean, p_proof_note text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  t public.teams%ROWTYPE; n int; reps int := 0; fee int; rid uuid; cfg jsonb; el jsonb;
  mc public.member_credentials%ROWTYPE; is_remove boolean;
BEGIN
  SELECT value INTO cfg FROM public.site_settings WHERE key = 'team_editor';
  IF NOT COALESCE((cfg->>'open')::boolean, false) THEN
    RETURN jsonb_build_object('success', false, 'error', COALESCE(cfg->>'closed_message', 'Team member editing is currently closed.'));
  END IF;
  SELECT * INTO t FROM public.teams WHERE team_id = upper(trim(p_team_id)) AND passcode = trim(p_passcode);
  IF NOT FOUND THEN RETURN jsonb_build_object('success', false, 'error', 'Invalid Team ID or Password'); END IF;
  IF NOT COALESCE(p_consent, false) THEN RETURN jsonb_build_object('success', false, 'error', 'You must confirm the change conditions'); END IF;
  n := COALESCE(jsonb_array_length(p_changes), 0);
  IF n < 1 THEN RETURN jsonb_build_object('success', false, 'error', 'Add at least one member change'); END IF;
  IF EXISTS (SELECT 1 FROM public.team_member_change_requests WHERE team_id = t.team_id AND status = 'pending') THEN
    RETURN jsonb_build_object('success', false, 'error', 'You already have a pending request. Please wait for the coordinator to review it.');
  END IF;
  FOR el IN SELECT value FROM jsonb_array_elements(p_changes) LOOP
    is_remove := COALESCE(el->>'kind','') = 'remove';
    IF NULLIF(trim(COALESCE(el->>'outgoing_roll','')), '') IS NULL THEN
      RETURN jsonb_build_object('success', false, 'error', 'Choose the member for every change');
    END IF;
    SELECT * INTO mc FROM public.member_credentials WHERE team_id = t.team_id
       AND lower(trim(COALESCE(member_roll,''))) = lower(trim(el->>'outgoing_roll')) LIMIT 1;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', false, 'error', 'No member with roll ' || (el->>'outgoing_roll') || ' is registered in this team');
    END IF;
    IF lower(trim(COALESCE(t.leader_roll,''))) = lower(trim(el->>'outgoing_roll')) OR mc.member_index = 0 THEN
      RETURN jsonb_build_object('success', false, 'error', 'The team leader cannot be removed or replaced here. Contact the coordinator.');
    END IF;
    IF NOT is_remove THEN
      reps := reps + 1;
      IF NULLIF(trim(COALESCE(el->>'incoming_roll','')), '') IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Enter the roll number of every new member');
      END IF;
      IF EXISTS (SELECT 1 FROM public.member_credentials WHERE lower(trim(COALESCE(member_roll,''))) = lower(trim(el->>'incoming_roll'))) THEN
        RETURN jsonb_build_object('success', false, 'error', 'Roll ' || (el->>'incoming_roll') || ' already belongs to a registered participant');
      END IF;
    END IF;
  END LOOP;
  fee := reps * 75;
  IF fee > 0 AND (p_transaction_id IS NULL OR length(trim(p_transaction_id)) < 4) THEN
    RETURN jsonb_build_object('success', false, 'error', 'A valid payment transaction ID is required');
  END IF;
  INSERT INTO public.team_member_change_requests (team_id, team_name, leader_email, changes, member_count, amount_due, transaction_id, consent_confirmed, proof_note)
  VALUES (t.team_id, t.team_name, COALESCE(t.leader_email, ''), p_changes, n, fee,
     NULLIF(trim(COALESCE(p_transaction_id,'')), ''), true, NULLIF(trim(COALESCE(p_proof_note, '')), ''))
  RETURNING id INTO rid;
  FOR el IN SELECT value FROM jsonb_array_elements(p_changes) LOOP
    SELECT * INTO mc FROM public.member_credentials WHERE team_id = t.team_id
       AND lower(trim(COALESCE(member_roll,''))) = lower(trim(el->>'outgoing_roll')) LIMIT 1;
    INSERT INTO public.member_change_confirmations (request_id, team_id, outgoing_name, outgoing_roll, outgoing_email, incoming_name)
    VALUES (rid, t.team_id, mc.member_name, mc.member_roll, mc.member_email,
      CASE WHEN COALESCE(el->>'kind','') = 'remove' THEN '(removed — no replacement)' ELSE trim(el->>'incoming_name') END);
  END LOOP;
  RETURN jsonb_build_object('success', true, 'request_id', rid, 'team_id', t.team_id, 'team_name', t.team_name,
    'leader_email', t.leader_email, 'amount_due', fee, 'member_count', n,
    'confirmations', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', c.outgoing_name, 'roll', c.outgoing_roll,
        'email', c.outgoing_email, 'incoming_name', c.incoming_name, 'token', c.token))
      FROM public.member_change_confirmations c WHERE c.request_id = rid), '[]'::jsonb));
END;
$function$;

CREATE OR REPLACE FUNCTION public.review_member_change_request(_id uuid, _approve boolean, _note text DEFAULT NULL::text, _txn_verified boolean DEFAULT false)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  r public.team_member_change_requests%ROWTYPE; t public.teams%ROWTYPE; el jsonb; md jsonb; arr text[];
  outroll text; outn text; newname text; applied int := 0; op text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RETURN jsonb_build_object('success', false, 'error', 'Not authorized'); END IF;
  SELECT email INTO op FROM auth.users WHERE id = auth.uid();
  SELECT * INTO r FROM public.team_member_change_requests WHERE id = _id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('success', false, 'error', 'Request not found'); END IF;
  IF r.status <> 'pending' THEN RETURN jsonb_build_object('success', false, 'error', 'This request has already been reviewed'); END IF;
  IF NOT COALESCE(_approve, false) THEN
    UPDATE public.team_member_change_requests SET status = 'rejected', review_note = _note, reviewed_by = op, reviewed_at = now() WHERE id = r.id;
    INSERT INTO public.staff_audit (staff_email, staff_name, action, details)
    VALUES (COALESCE(op, 'unknown'), 'coordinator', 'member_change_rejected', jsonb_build_object('request_id', r.id, 'team_id', r.team_id));
    RETURN jsonb_build_object('success', true, 'status', 'rejected', 'team_id', r.team_id, 'team_name', r.team_name, 'leader_email', r.leader_email, 'applied', 0);
  END IF;
  IF r.amount_due > 0 AND NOT COALESCE(_txn_verified, false) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Confirm the payment transaction ID before approving');
  END IF;
  IF EXISTS (SELECT 1 FROM public.member_change_confirmations c WHERE c.request_id = r.id AND c.status <> 'confirmed') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Every outgoing member must confirm their removal before this can be approved');
  END IF;
  SELECT * INTO t FROM public.teams WHERE team_id = r.team_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('success', false, 'error', 'Team no longer exists'); END IF;
  md := COALESCE(t.member_details, '[]'::jsonb);
  IF jsonb_typeof(md) <> 'array' THEN md := '[]'::jsonb; END IF;
  arr := COALESCE(t.team_members, ARRAY[]::text[]);
  FOR el IN SELECT value FROM jsonb_array_elements(r.changes) LOOP
    outroll := lower(trim(COALESCE(el->>'outgoing_roll', '')));
    CONTINUE WHEN outroll = '';
    SELECT member_name INTO outn FROM public.member_credentials WHERE team_id = r.team_id AND lower(trim(COALESCE(member_roll,''))) = outroll LIMIT 1;
    CONTINUE WHEN outn IS NULL;
    IF COALESCE(el->>'kind','') = 'remove' THEN
      DELETE FROM public.member_credentials WHERE team_id = r.team_id AND lower(trim(COALESCE(member_roll,''))) = outroll;
      SELECT COALESCE(jsonb_agg(e ORDER BY ord), '[]'::jsonb) INTO md
        FROM jsonb_array_elements(md) WITH ORDINALITY AS q(e, ord) WHERE lower(trim(COALESCE(e->>'roll', ''))) <> outroll;
      arr := array_remove(arr, outn);
      applied := applied + 1;
      CONTINUE;
    END IF;
    newname := trim(COALESCE(el->>'incoming_name', ''));
    CONTINUE WHEN newname = '';
    UPDATE public.member_credentials
       SET member_name = newname,
           member_email = COALESCE(NULLIF(trim(COALESCE(el->>'incoming_email', '')), ''), member_email),
           member_roll = COALESCE(NULLIF(trim(COALESCE(el->>'incoming_roll', '')), ''), member_roll),
           member_photo_url = COALESCE(NULLIF(trim(COALESCE(el->>'incoming_photo_url', '')), ''), member_photo_url),
           certificate_url = NULL, certificate_telegram_file_id = NULL, certificate_issued_at = NULL
     WHERE team_id = r.team_id AND lower(trim(COALESCE(member_roll,''))) = outroll;
    SELECT COALESCE(jsonb_agg(
             CASE WHEN lower(trim(COALESCE(e->>'roll', ''))) = outroll
                  THEN e || jsonb_strip_nulls(jsonb_build_object(
                        'name', newname,
                        'roll', NULLIF(trim(COALESCE(el->>'incoming_roll', '')), ''),
                        'course', NULLIF(trim(COALESCE(el->>'incoming_course', '')), ''),
                        'email', NULLIF(trim(COALESCE(el->>'incoming_email', '')), ''),
                        'phone', NULLIF(trim(COALESCE(el->>'incoming_phone', '')), ''),
                        'photo_url', NULLIF(trim(COALESCE(el->>'incoming_photo_url', '')), '')))
                  ELSE e END ORDER BY ord), '[]'::jsonb)
      INTO md FROM jsonb_array_elements(md) WITH ORDINALITY AS q(e, ord);
    arr := array_replace(arr, outn, newname);
    applied := applied + 1;
  END LOOP;
  UPDATE public.teams SET member_details = md, team_members = arr WHERE team_id = r.team_id;
  UPDATE public.team_member_change_requests SET status = 'approved', review_note = _note, reviewed_by = op, reviewed_at = now() WHERE id = r.id;
  INSERT INTO public.staff_audit (staff_email, staff_name, action, details)
  VALUES (COALESCE(op, 'unknown'), 'coordinator', 'member_change_approved',
          jsonb_build_object('request_id', r.id, 'team_id', r.team_id, 'applied', applied, 'transaction_id', r.transaction_id));
  RETURN jsonb_build_object('success', true, 'status', 'approved', 'applied', applied, 'team_id', r.team_id, 'team_name', r.team_name,
    'leader_email', r.leader_email, 'changes', r.changes);
END;
$function$;