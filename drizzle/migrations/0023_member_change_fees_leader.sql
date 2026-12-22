CREATE OR REPLACE FUNCTION public.submit_member_change_request(p_team_id text, p_passcode text, p_changes jsonb, p_transaction_id text, p_consent boolean, p_proof_note text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  t public.teams%ROWTYPE; n int; reps int := 0; fee int; rid uuid; cfg jsonb; el jsonb;
  mc public.member_credentials%ROWTYPE; is_remove boolean; rems int := 0; newlead text; leaving_leader boolean := false; outs text[] := ARRAY[]::text[]; ins text[] := ARRAY[]::text[];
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
    IF lower(trim(COALESCE(t.leader_roll,''))) = lower(trim(el->>'outgoing_roll')) THEN leaving_leader := true; END IF;
    newlead := COALESCE(newlead, NULLIF(lower(trim(COALESCE(el->>'new_leader_roll',''))), ''));
    outs := outs || lower(trim(el->>'outgoing_roll'));
    IF is_remove THEN rems := rems + 1; ELSE ins := ins || lower(trim(COALESCE(el->>'incoming_roll',''))); END IF;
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
  IF leaving_leader THEN
    IF newlead IS NULL THEN
      RETURN jsonb_build_object('success', false, 'error', 'Choose who becomes the new team leader');
    END IF;
    IF newlead = ANY(outs) OR NOT (newlead = ANY(ins) OR EXISTS (SELECT 1 FROM public.member_credentials WHERE team_id = t.team_id AND lower(trim(COALESCE(member_roll,''))) = newlead)) THEN
      RETURN jsonb_build_object('success', false, 'error', 'The new leader must be a member who stays in the team');
    END IF;
  ELSE
    newlead := NULL;
  END IF;
  IF (SELECT count(*) FROM public.member_credentials WHERE team_id = t.team_id) - rems < 1 THEN
    RETURN jsonb_build_object('success', false, 'error', 'A team must keep at least one member');
  END IF;
  fee := reps * 75 + rems * 50;
  IF fee > 0 AND (p_transaction_id IS NULL OR length(trim(p_transaction_id)) < 4) THEN
    RETURN jsonb_build_object('success', false, 'error', 'A valid payment transaction ID is required');
  END IF;
  IF newlead IS NOT NULL THEN
    SELECT jsonb_agg(e || jsonb_build_object('new_leader_roll', newlead)) INTO p_changes FROM jsonb_array_elements(p_changes) e;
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

-- When a request with a new leader is approved, hand leadership to that member.
CREATE OR REPLACE FUNCTION public.apply_member_change_leader()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE nl text; md jsonb; nle jsonb; li int; ni int;
BEGIN
  IF NEW.status <> 'approved' OR OLD.status = 'approved' THEN RETURN NEW; END IF;
  SELECT NULLIF(lower(trim(COALESCE(e->>'new_leader_roll',''))), '') INTO nl FROM jsonb_array_elements(NEW.changes) e WHERE e ? 'new_leader_roll' LIMIT 1;
  IF nl IS NULL THEN RETURN NEW; END IF;
  SELECT member_details INTO md FROM public.teams WHERE team_id = NEW.team_id;
  IF md IS NULL OR jsonb_typeof(md) <> 'array' THEN RETURN NEW; END IF;
  SELECT e INTO nle FROM jsonb_array_elements(md) e WHERE lower(trim(COALESCE(e->>'roll',''))) = nl LIMIT 1;
  IF nle IS NULL THEN RETURN NEW; END IF;
  SELECT COALESCE(jsonb_agg(CASE WHEN lower(trim(COALESCE(e->>'roll',''))) = nl THEN e || '{"role":"leader"}'::jsonb ELSE e - 'role' END ORDER BY ord), '[]'::jsonb)
    INTO md FROM jsonb_array_elements(md) WITH ORDINALITY AS q(e, ord);
  UPDATE public.teams SET member_details = md, team_leader = COALESCE(nle->>'name', team_leader),
         leader_email = COALESCE(nle->>'email', leader_email), leader_phone = COALESCE(nle->>'phone', leader_phone),
         leader_roll = COALESCE(nle->>'roll', leader_roll)
   WHERE team_id = NEW.team_id;
  SELECT min(member_index) INTO li FROM public.member_credentials WHERE team_id = NEW.team_id;
  SELECT member_index INTO ni FROM public.member_credentials WHERE team_id = NEW.team_id AND lower(trim(COALESCE(member_roll,''))) = nl LIMIT 1;
  IF ni IS NOT NULL AND li IS NOT NULL AND ni <> li THEN
    UPDATE public.member_credentials SET member_index = -999 WHERE team_id = NEW.team_id AND member_index = li;
    UPDATE public.member_credentials SET member_index = li WHERE team_id = NEW.team_id AND member_index = ni;
    UPDATE public.member_credentials SET member_index = ni WHERE team_id = NEW.team_id AND member_index = -999;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.apply_member_change_leader() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_apply_member_change_leader ON public.team_member_change_requests;
CREATE TRIGGER trg_apply_member_change_leader AFTER UPDATE OF status ON public.team_member_change_requests
  FOR EACH ROW EXECUTE FUNCTION public.apply_member_change_leader();