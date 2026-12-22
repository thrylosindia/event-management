DROP POLICY IF EXISTS teams_insert ON public.teams;
CREATE POLICY teams_insert ON public.teams FOR INSERT TO anon, authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'admin')
  OR (
    char_length(trim(team_name)) BETWEEN 1 AND 120
    AND char_length(trim(team_leader)) BETWEEN 1 AND 120
    AND char_length(team_id) BETWEEN 1 AND 40
    AND coalesce(is_winner, false) = false
    AND coalesce(is_finalist, false) = false
    AND winner_rank IS NULL
    AND marks IS NULL
    AND payment_status = 'pending'
    AND receipt_token IS NULL
    AND receipt_no IS NULL
    AND result_token IS NULL
    AND certificate_url IS NULL
    AND room_number IS NULL
  )
);