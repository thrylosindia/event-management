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
    IF lower(trim(COALESCE(t.leader_roll,''))) = lower(trim(el->>'outgoing_roll')) THEN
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