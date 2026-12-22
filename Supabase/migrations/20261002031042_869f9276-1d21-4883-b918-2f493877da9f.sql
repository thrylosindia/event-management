ALTER TABLE public.teams
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS payment_reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_reviewed_by text,
  ADD COLUMN IF NOT EXISTS payment_note text,
  ADD COLUMN IF NOT EXISTS payment_amount integer NOT NULL DEFAULT 600,
  ADD COLUMN IF NOT EXISTS receipt_token text UNIQUE,
  ADD COLUMN IF NOT EXISTS receipt_no text UNIQUE;
CREATE INDEX IF NOT EXISTS idx_teams_payment_status ON public.teams(payment_status);

CREATE OR REPLACE FUNCTION public.get_payment_receipt(_token text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT CASE WHEN t.team_id IS NULL THEN jsonb_build_object('found', false) ELSE jsonb_build_object(
    'found', true, 'receipt_no', t.receipt_no, 'team_id', t.team_id, 'team_name', t.team_name,
    'team_leader', t.team_leader, 'leader_roll', t.leader_roll, 'amount', t.payment_amount,
    'transaction_id', t.payment_transaction_id, 'verified_at', t.payment_reviewed_at,
    'registered_at', t.created_at, 'members', coalesce(to_jsonb(t.team_members), '[]'::jsonb)) END
  FROM (SELECT 1) x LEFT JOIN public.teams t ON t.receipt_token = _token AND t.payment_status = 'approved' AND length(coalesce(_token,'')) >= 16;
$$;
GRANT EXECUTE ON FUNCTION public.get_payment_receipt(text) TO anon, authenticated;