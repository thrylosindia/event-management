ALTER TABLE public.teams ADD COLUMN IF NOT EXISTS public_member_details jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE OR REPLACE FUNCTION public.sync_public_member_details()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.public_member_details := CASE
    WHEN jsonb_typeof(NEW.member_details) = 'array' THEN COALESCE((
      SELECT jsonb_agg(
        jsonb_strip_nulls(jsonb_build_object(
          'name', elem->>'name',
          'role', elem->>'role',
          'photo_url', elem->>'photo_url',
          'avatar_url', elem->>'avatar_url'
        ))
      )
      FROM jsonb_array_elements(NEW.member_details) AS elem
    ), '[]'::jsonb)
    ELSE '[]'::jsonb
  END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_public_member_details ON public.teams;
CREATE TRIGGER trg_sync_public_member_details
BEFORE INSERT OR UPDATE OF member_details ON public.teams
FOR EACH ROW EXECUTE FUNCTION public.sync_public_member_details();

UPDATE public.teams
SET public_member_details = CASE
  WHEN jsonb_typeof(member_details) = 'array' THEN COALESCE((
    SELECT jsonb_agg(
      jsonb_strip_nulls(jsonb_build_object(
        'name', elem->>'name',
        'role', elem->>'role',
        'photo_url', elem->>'photo_url',
        'avatar_url', elem->>'avatar_url'
      ))
    )
    FROM jsonb_array_elements(member_details) AS elem
  ), '[]'::jsonb)
  ELSE '[]'::jsonb
END;

CREATE OR REPLACE VIEW public.public_teams
WITH (security_invoker = true)
AS
SELECT
  t.team_id,
  t.team_name,
  t.team_logo_url,
  CASE WHEN public.results_released() THEN t.marks ELSE NULL::integer END AS marks,
  t.room_number,
  t.team_leader,
  t.team_members,
  t.is_finalist,
  t.is_winner,
  t.winner_rank,
  t.winner_photo_url,
  t.created_at,
  t.public_member_details AS member_details,
  COALESCE(
    jsonb_typeof(t.member_details) = 'array'
    AND jsonb_array_length(t.member_details) > 0
    AND jsonb_array_length(COALESCE(t.member_details->0->'submissions', '[]'::jsonb)) > 0,
    false
  ) AS has_submission
FROM public.teams t;

REVOKE ALL ON public.teams FROM anon;
GRANT SELECT (team_id, team_name, team_logo_url, marks, room_number, team_leader, team_members, is_finalist, is_winner, winner_rank, winner_photo_url, created_at, public_member_details, member_details) ON public.teams TO anon;
GRANT SELECT ON public.public_teams TO anon, authenticated;
GRANT ALL ON public.public_teams TO service_role;