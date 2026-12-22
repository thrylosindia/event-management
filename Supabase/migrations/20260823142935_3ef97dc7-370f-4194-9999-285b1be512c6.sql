-- Postgres column privileges are additive: revoking single columns is a no-op while
-- the role still holds table-level SELECT. Switch anon to an explicit allow-list.

REVOKE SELECT ON public.teams FROM anon;
GRANT SELECT (id, team_id, team_name, team_leader, team_members, is_winner, winner_rank,
              created_at, updated_at, marks, room_number, winner_photo_url,
              team_logo_url, is_finalist) ON public.teams TO anon;

REVOKE SELECT ON public.member_credentials FROM anon;
GRANT SELECT (id, team_id, member_index, member_id, member_name, certificate_url, card_url,
              credentials_emailed_at, certificate_issued_at, created_at, updated_at) ON public.member_credentials TO anon;

NOTIFY pgrst, 'reload schema';