-- 1. Privacy-safe public view for results pages (strips member emails/phones)
CREATE OR REPLACE VIEW public.public_teams AS
SELECT
  t.team_id,
  t.team_name,
  t.team_logo_url,
  t.marks,
  t.room_number,
  t.team_leader,
  t.team_members,
  t.is_finalist,
  t.is_winner,
  t.winner_rank,
  t.winner_photo_url,
  t.created_at,
  CASE
    WHEN jsonb_typeof(t.member_details) = 'array' THEN
      (SELECT jsonb_agg(e.elem - 'email' - 'phone') FROM jsonb_array_elements(t.member_details) AS e(elem))
    ELSE NULL
  END AS member_details
FROM public.teams t;

GRANT SELECT ON public.public_teams TO anon, authenticated;

-- 2. Column-level privacy: anonymous visitors can no longer read sensitive columns.
--    Coordinators/admins authenticate via Supabase Auth (role 'authenticated') and keep full access.
REVOKE SELECT (passcode, leader_email, leader_phone, leader_roll, member_details, certificate_url) ON public.teams FROM anon;
REVOKE SELECT (member_email, member_passcode, certificate_telegram_file_id, card_telegram_file_id) ON public.member_credentials FROM anon;

-- 3. Indexes for result-release traffic (ordering + filtered lists)
CREATE INDEX IF NOT EXISTS idx_teams_marks_desc ON public.teams (marks DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_teams_finalists_marks ON public.teams (marks DESC NULLS LAST) WHERE is_finalist = true;
CREATE INDEX IF NOT EXISTS idx_teams_winners_rank ON public.teams (winner_rank) WHERE is_winner = true;

NOTIFY pgrst, 'reload schema';