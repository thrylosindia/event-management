ALTER TABLE public.member_credentials
  ADD COLUMN IF NOT EXISTS member_roll text,
  ADD COLUMN IF NOT EXISTS member_photo_url text;

UPDATE public.member_credentials mc
   SET member_roll = COALESCE(mc.member_roll, sub.roll),
       member_photo_url = COALESCE(mc.member_photo_url, sub.photo_url)
  FROM (
    SELECT t.team_id,
           NULLIF(trim(COALESCE(e->>'roll','')), '') AS roll,
           NULLIF(trim(COALESCE(e->>'photo_url','')), '') AS photo_url,
           lower(trim(COALESCE(e->>'name',''))) AS nm
      FROM public.teams t
      CROSS JOIN LATERAL jsonb_array_elements(
        CASE WHEN jsonb_typeof(COALESCE(t.member_details,'[]'::jsonb)) = 'array'
             THEN t.member_details ELSE '[]'::jsonb END) AS e
  ) sub
 WHERE sub.team_id = mc.team_id
   AND sub.nm = lower(trim(mc.member_name));

CREATE UNIQUE INDEX IF NOT EXISTS member_credentials_roll_unique
  ON public.member_credentials (lower(trim(member_roll)))
  WHERE member_roll IS NOT NULL AND trim(member_roll) <> '';

CREATE OR REPLACE FUNCTION public.rolls_taken(_rolls text[])
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE(jsonb_agg(DISTINCT lower(trim(m.member_roll))), '[]'::jsonb)
  FROM public.member_credentials m
  WHERE m.member_roll IS NOT NULL
    AND lower(trim(m.member_roll)) = ANY (SELECT lower(trim(x)) FROM unnest(_rolls) x);
$$;

CREATE TABLE IF NOT EXISTS public.member_change_confirmations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.team_member_change_requests(id) ON DELETE CASCADE,
  team_id text NOT NULL,
  outgoing_name text NOT NULL,
  outgoing_roll text NOT NULL,
  outgoing_email text,
  incoming_name text NOT NULL,
  token text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(16), 'hex'),
  status text NOT NULL DEFAULT 'pending',
  note text,
  responded_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT ON public.member_change_confirmations TO authenticated;
GRANT ALL ON public.member_change_confirmations TO service_role;

ALTER TABLE public.member_change_confirmations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view confirmations"
  ON public.member_change_confirmations FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_member_change_confirmations_updated_at
  BEFORE UPDATE ON public.member_change_confirmations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS member_change_confirmations_request_idx
  ON public.member_change_confirmations (request_id);

CREATE OR REPLACE FUNCTION public.submit_member_change_request(
  p_team_id text, p_passcode text, p_changes jsonb,
  p_transaction_id text, p_consent boolean, p_proof_note text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  t public.teams%ROWTYPE;
  n int;
  rid uuid;
  cfg jsonb;
  el jsonb;
  mc public.member_credentials%ROWTYPE;
  outs jsonb := '[]'::jsonb;
  tok text;
BEGIN
  SELECT value INTO cfg FROM public.site_settings WHERE key = 'team_editor';
  IF NOT COALESCE((cfg->>'open')::boolean, false) THEN
    RETURN jsonb_build_object('success', false, 'error',
      COALESCE(cfg->>'closed_message', 'Team member editing is currently closed.'));
  END IF;

  SELECT * INTO t FROM public.teams
   WHERE team_id = upper(trim(p_team_id)) AND passcode = trim(p_passcode);
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid Team ID or Password');
  END IF;

  IF NOT COALESCE(p_consent, false) THEN
    RETURN jsonb_build_object('success', false, 'error', 'You must confirm the replacement conditions');
  END IF;

  n := COALESCE(jsonb_array_length(p_changes), 0);
  IF n < 1 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Add at least one member replacement');
  END IF;

  IF p_transaction_id IS NULL OR length(trim(p_transaction_id)) < 4 THEN
    RETURN jsonb_build_object('success', false, 'error', 'A valid payment transaction ID is required');
  END IF;

  IF EXISTS (SELECT 1 FROM public.team_member_change_requests
              WHERE team_id = t.team_id AND status = 'pending') THEN
    RETURN jsonb_build_object('success', false, 'error',
      'You already have a pending request. Please wait for the coordinator to review it.');
  END IF;

  FOR el IN SELECT value FROM jsonb_array_elements(p_changes) LOOP
    IF NULLIF(trim(COALESCE(el->>'outgoing_roll','')), '') IS NULL THEN
      RETURN jsonb_build_object('success', false, 'error', 'Enter the roll number of every member being replaced');
    END IF;
    IF NULLIF(trim(COALESCE(el->>'incoming_roll','')), '') IS NULL THEN
      RETURN jsonb_build_object('success', false, 'error', 'Enter the roll number of every new member');
    END IF;
    SELECT * INTO mc FROM public.member_credentials
     WHERE team_id = t.team_id
       AND lower(trim(COALESCE(member_roll,''))) = lower(trim(el->>'outgoing_roll')) LIMIT 1;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', false, 'error',
        'No member with roll ' || (el->>'outgoing_roll') || ' is registered in this team');
    END IF;
    IF EXISTS (SELECT 1 FROM public.member_credentials
                WHERE lower(trim(COALESCE(member_roll,''))) = lower(trim(el->>'incoming_roll'))) THEN
      RETURN jsonb_build_object('success', false, 'error',
        'Roll ' || (el->>'incoming_roll') || ' already belongs to a registered participant');
    END IF;
    outs := outs || jsonb_build_object('roll', mc.member_roll, 'name', mc.member_name, 'email', mc.member_email);
  END LOOP;

  INSERT INTO public.team_member_change_requests
    (team_id, team_name, leader_email, changes, member_count, amount_due,
     transaction_id, consent_confirmed, proof_note)
  VALUES (t.team_id, t.team_name, COALESCE(t.leader_email, ''), p_changes, n, n * 100,
     trim(p_transaction_id), true, NULLIF(trim(COALESCE(p_proof_note, '')), ''))
  RETURNING id INTO rid;

  FOR el IN SELECT value FROM jsonb_array_elements(p_changes) LOOP
    SELECT * INTO mc FROM public.member_credentials
     WHERE team_id = t.team_id
       AND lower(trim(COALESCE(member_roll,''))) = lower(trim(el->>'outgoing_roll')) LIMIT 1;
    INSERT INTO public.member_change_confirmations
      (request_id, team_id, outgoing_name, outgoing_roll, outgoing_email, incoming_name)
    VALUES (rid, t.team_id, mc.member_name, mc.member_roll, mc.member_email, trim(el->>'incoming_name'));
  END LOOP;

  RETURN jsonb_build_object('success', true, 'request_id', rid,
    'team_id', t.team_id, 'team_name', t.team_name, 'leader_email', t.leader_email,
    'amount_due', n * 100, 'member_count', n,
    'confirmations', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('name', c.outgoing_name, 'roll', c.outgoing_roll,
        'email', c.outgoing_email, 'incoming_name', c.incoming_name, 'token', c.token))
      FROM public.member_change_confirmations c WHERE c.request_id = rid), '[]'::jsonb));
END;
$$;

CREATE OR REPLACE FUNCTION public.get_member_change_confirmation(_token text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE c public.member_change_confirmations%ROWTYPE; r public.team_member_change_requests%ROWTYPE;
BEGIN
  SELECT * INTO c FROM public.member_change_confirmations WHERE token = trim(COALESCE(_token, ''));
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'This confirmation link is not valid.');
  END IF;
  SELECT * INTO r FROM public.team_member_change_requests WHERE id = c.request_id;
  RETURN jsonb_build_object('success', true, 'status', c.status, 'team_id', c.team_id,
    'team_name', r.team_name, 'outgoing_name', c.outgoing_name, 'outgoing_roll', c.outgoing_roll,
    'incoming_name', c.incoming_name, 'request_status', r.status, 'responded_at', c.responded_at,
    'note', c.note);
END;
$$;

CREATE OR REPLACE FUNCTION public.respond_member_change_confirmation(
  _token text, _accept boolean, _note text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE c public.member_change_confirmations%ROWTYPE;
BEGIN
  SELECT * INTO c FROM public.member_change_confirmations
   WHERE token = trim(COALESCE(_token, '')) FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'This confirmation link is not valid.');
  END IF;
  IF c.status <> 'pending' THEN
    RETURN jsonb_build_object('success', false, 'error', 'You have already responded to this request.',
      'status', c.status);
  END IF;
  UPDATE public.member_change_confirmations
     SET status = CASE WHEN COALESCE(_accept, false) THEN 'confirmed' ELSE 'refused' END,
         note = NULLIF(trim(COALESCE(_note, '')), ''), responded_at = now()
   WHERE id = c.id RETURNING * INTO c;
  RETURN jsonb_build_object('success', true, 'status', c.status, 'team_id', c.team_id,
    'outgoing_name', c.outgoing_name);
END;
$$;

CREATE OR REPLACE FUNCTION public.member_change_requests_admin()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
  END IF;
  RETURN jsonb_build_object('success', true, 'requests', COALESCE((
    SELECT jsonb_agg(to_jsonb(r) || jsonb_build_object('confirmations', COALESCE((
      SELECT jsonb_agg(to_jsonb(c) ORDER BY c.created_at)
        FROM public.member_change_confirmations c WHERE c.request_id = r.id), '[]'::jsonb))
      ORDER BY r.created_at DESC)
    FROM public.team_member_change_requests r), '[]'::jsonb));
END;
$$;

CREATE OR REPLACE FUNCTION public.review_member_change_request(
  _id uuid, _approve boolean, _note text DEFAULT NULL::text, _txn_verified boolean DEFAULT false)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  r public.team_member_change_requests%ROWTYPE;
  t public.teams%ROWTYPE;
  el jsonb;
  md jsonb;
  arr text[];
  outroll text;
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

  IF EXISTS (SELECT 1 FROM public.member_change_confirmations c
              WHERE c.request_id = r.id AND c.status <> 'confirmed') THEN
    RETURN jsonb_build_object('success', false,
      'error', 'Every outgoing member must confirm their removal before this can be approved');
  END IF;

  SELECT * INTO t FROM public.teams WHERE team_id = r.team_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Team no longer exists');
  END IF;

  md := COALESCE(t.member_details, '[]'::jsonb);
  IF jsonb_typeof(md) <> 'array' THEN md := '[]'::jsonb; END IF;
  arr := COALESCE(t.team_members, ARRAY[]::text[]);

  FOR el IN SELECT value FROM jsonb_array_elements(r.changes) LOOP
    outroll := lower(trim(COALESCE(el->>'outgoing_roll', '')));
    newname := trim(COALESCE(el->>'incoming_name', ''));
    CONTINUE WHEN outroll = '' OR newname = '';

    SELECT member_name INTO outn FROM public.member_credentials
      WHERE team_id = r.team_id AND lower(trim(COALESCE(member_roll,''))) = outroll LIMIT 1;
    CONTINUE WHEN outn IS NULL;

    UPDATE public.member_credentials
       SET member_name = newname,
           member_email = COALESCE(NULLIF(trim(COALESCE(el->>'incoming_email', '')), ''), member_email),
           member_roll = COALESCE(NULLIF(trim(COALESCE(el->>'incoming_roll', '')), ''), member_roll),
           member_photo_url = COALESCE(NULLIF(trim(COALESCE(el->>'incoming_photo_url', '')), ''), member_photo_url),
           certificate_url = NULL,
           certificate_telegram_file_id = NULL,
           certificate_issued_at = NULL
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