-- Draft/release workflow for results (marks).
-- Marks (teams.marks totals + category-wise team_evaluations) stay hidden from
-- public pages until a coordinator admin releases them all at once.

-- 1) Release flag reader (public-safe)
CREATE OR REPLACE FUNCTION public.results_released()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT COALESCE((SELECT (value->>'released')::boolean FROM public.site_settings WHERE key = 'results'), false);
$$;

-- 2) Gate the marks column of the public view on the release flag.
--    (same columns/types as before; only marks is conditionally nulled)
CREATE OR REPLACE VIEW public.public_teams AS
SELECT
  team_id,
  team_name,
  team_logo_url,
  CASE WHEN public.results_released() THEN t.marks ELSE NULL::integer END AS marks,
  room_number,
  team_leader,
  team_members,
  is_finalist,
  is_winner,
  winner_rank,
  winner_photo_url,
  created_at,
  CASE
    WHEN jsonb_typeof(member_details) = 'array'::text THEN (
      SELECT jsonb_agg(e.elem - 'email'::text - 'phone'::text)
      FROM jsonb_array_elements(t.member_details) e(elem))
    ELSE NULL::jsonb
  END AS member_details,
  COALESCE(
    jsonb_typeof(member_details) = 'array'::text
    AND jsonb_array_length(member_details) > 0
    AND jsonb_array_length(COALESCE((member_details -> 0) -> 'submissions'::text, '[]'::jsonb)) > 0,
    false) AS has_submission
FROM teams t;

-- 3) Public category-wise marks for one team — only after release.
CREATE OR REPLACE FUNCTION public.public_team_marks(_team_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE
  t public.teams%ROWTYPE;
BEGIN
  IF NOT public.results_released() THEN
    RETURN jsonb_build_object('success', true, 'released', false);
  END IF;

  SELECT * INTO t FROM public.teams WHERE team_id = upper(trim(_team_id));
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unknown team');
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'released', true,
    'team_id', t.team_id,
    'team_name', t.team_name,
    'total', COALESCE(t.marks,
      (SELECT COALESCE(SUM(e.marks), 0)::int FROM public.team_evaluations e WHERE e.team_id = t.team_id)),
    'criteria', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'name', c.name,
          'marks', e.marks,
          'max_marks', c.max_marks,
          'remarks', e.remarks)
        ORDER BY c.display_order)
      FROM public.team_evaluations e
      JOIN public.evaluation_criteria c ON c.id = e.criterion_id
      WHERE e.team_id = t.team_id),
      '[]'::jsonb));
END;
$function$;

-- 4) Admin-only release toggle (OTP email verification happens in the portal
--    before this is invoked, same pattern as the QR regeneration flow).
CREATE OR REPLACE FUNCTION public.set_results_released(_released boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE
  v jsonb;
  op text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
  END IF;

  SELECT email INTO op FROM auth.users WHERE id = auth.uid();

  INSERT INTO public.site_settings (key, value)
  VALUES ('results', jsonb_build_object(
    'released', _released,
    'released_at', CASE WHEN _released THEN to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') ELSE NULL END,
    'released_by', op))
  ON CONFLICT (key) DO UPDATE SET value = jsonb_build_object(
    'released', _released,
    'released_at', CASE WHEN _released
      THEN to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      ELSE public.site_settings.value->>'released_at' END,
    'released_by', op),
    updated_at = now()
  RETURNING value INTO v;

  RETURN jsonb_build_object('success', true, 'value', v);
END;
$function$;

GRANT EXECUTE ON FUNCTION public.results_released() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.public_team_marks(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_results_released(boolean) TO authenticated;