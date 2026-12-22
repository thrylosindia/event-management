CREATE TABLE public.team_member_change_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id text NOT NULL REFERENCES public.teams(team_id) ON DELETE CASCADE,
  team_name text,
  leader_email text NOT NULL,
  changes jsonb NOT NULL DEFAULT '[]'::jsonb,
  member_count int NOT NULL DEFAULT 0,
  amount_due int NOT NULL DEFAULT 0,
  transaction_id text,
  consent_confirmed boolean NOT NULL DEFAULT false,
  proof_note text,
  status text NOT NULL DEFAULT 'pending',
  review_note text,
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_member_change_requests TO authenticated;
GRANT ALL ON public.team_member_change_requests TO service_role;

ALTER TABLE public.team_member_change_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage change requests"
  ON public.team_member_change_requests FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_team_member_change_requests_updated_at
  BEFORE UPDATE ON public.team_member_change_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_tmcr_team ON public.team_member_change_requests(team_id);
CREATE INDEX idx_tmcr_status ON public.team_member_change_requests(status, created_at DESC);

-- Public submission path: validated against the team passcode, never RLS-open.
CREATE OR REPLACE FUNCTION public.submit_member_change_request(
  p_team_id text,
  p_passcode text,
  p_changes jsonb,
  p_transaction_id text,
  p_consent boolean,
  p_proof_note text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  t public.teams%ROWTYPE;
  n int;
  rid uuid;
  cfg jsonb;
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

  INSERT INTO public.team_member_change_requests
    (team_id, team_name, leader_email, changes, member_count, amount_due,
     transaction_id, consent_confirmed, proof_note)
  VALUES (t.team_id, t.team_name, COALESCE(t.leader_email, ''), p_changes, n, n * 100,
     trim(p_transaction_id), true, NULLIF(trim(COALESCE(p_proof_note, '')), ''))
  RETURNING id INTO rid;

  RETURN jsonb_build_object('success', true, 'request_id', rid,
    'team_name', t.team_name, 'leader_email', t.leader_email,
    'amount_due', n * 100, 'member_count', n);
END;
$$;

CREATE OR REPLACE FUNCTION public.set_team_editor_open(_open boolean, _message text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
  END IF;
  INSERT INTO public.site_settings (key, value)
  VALUES ('team_editor', jsonb_build_object('open', _open,
      'closed_message', COALESCE(_message, 'Team member editing is currently closed.')))
  ON CONFLICT (key) DO UPDATE SET value = jsonb_build_object('open', _open,
      'closed_message', COALESCE(_message, public.site_settings.value->>'closed_message',
        'Team member editing is currently closed.')),
    updated_at = now()
  RETURNING value INTO v;
  RETURN jsonb_build_object('success', true, 'value', v);
END;
$$;

INSERT INTO public.site_settings (key, value)
VALUES ('team_editor', jsonb_build_object('open', false,
  'closed_message', 'Team member editing is currently closed.'))
ON CONFLICT (key) DO NOTHING;