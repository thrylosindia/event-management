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
  END AS member_details,
  COALESCE(
    jsonb_typeof(t.member_details) = 'array'
    AND jsonb_array_length(t.member_details) > 0
    AND jsonb_array_length(COALESCE(t.member_details->0->'submissions', '[]'::jsonb)) > 0,
    false
  ) AS has_submission
FROM public.teams t;

GRANT SELECT ON public.public_teams TO anon, authenticated;
NOTIFY pgrst, 'reload schema';