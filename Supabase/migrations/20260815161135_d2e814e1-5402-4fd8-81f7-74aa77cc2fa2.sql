CREATE OR REPLACE FUNCTION public.get_certificate(_id text, _passcode text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id text := upper(trim(coalesce(_id, '')));
  v_pc text := trim(coalesce(_passcode, ''));
  v_member record;
  v_team record;
BEGIN
  IF v_id = '' OR v_pc = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'ID and passcode are required');
  END IF;

  SELECT * INTO v_member FROM public.member_credentials WHERE upper(member_id) = v_id LIMIT 1;

  IF FOUND THEN
    SELECT * INTO v_team FROM public.teams WHERE upper(team_id) = upper(v_member.team_id) LIMIT 1;
    IF coalesce(v_member.member_passcode, '') = v_pc OR coalesce(v_team.passcode, '') = v_pc THEN
      RETURN jsonb_build_object(
        'success', true,
        'kind', 'member',
        'member_id', v_member.member_id,
        'member_name', v_member.member_name,
        'team_id', v_member.team_id,
        'team_name', coalesce(v_team.team_name, v_member.team_id),
        'certificate_url', v_member.certificate_url,
        'card_url', v_member.card_url
      );
    END IF;
    RETURN jsonb_build_object('success', false, 'error', 'Invalid passcode for this member ID');
  END IF;

  SELECT * INTO v_team FROM public.teams WHERE upper(team_id) = v_id LIMIT 1;
  IF FOUND AND coalesce(v_team.passcode, '') = v_pc THEN
    RETURN jsonb_build_object(
      'success', true,
      'kind', 'team',
      'team_id', v_team.team_id,
      'team_name', v_team.team_name,
      'team_leader', v_team.team_leader,
      'certificate_url', v_team.certificate_url
    );
  END IF;

  RETURN jsonb_build_object('success', false, 'error', 'No matching ID and passcode found');
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_certificate(text, text) TO anon, authenticated, service_role;