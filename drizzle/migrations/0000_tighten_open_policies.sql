REVOKE SELECT ON public.teams FROM anon;
GRANT SELECT (id, team_id, team_name, team_leader, team_members, is_winner, winner_rank, created_at, updated_at, certificate_url, marks, room_number, winner_photo_url, team_logo_url, is_finalist, result_grade, public_member_details, payment_status, payment_amount) ON public.teams TO anon;

DROP POLICY IF EXISTS "Anyone can insert member credentials" ON public.member_credentials;
CREATE POLICY "Registration can insert member credentials" ON public.member_credentials FOR INSERT TO anon, authenticated
WITH CHECK (
  member_index BETWEEN 0 AND 10
  AND char_length(trim(member_name)) BETWEEN 1 AND 120
  AND EXISTS (SELECT 1 FROM public.teams t WHERE t.team_id = member_credentials.team_id AND t.created_at > now() - interval '30 minutes')
);

DROP POLICY IF EXISTS "Anyone can insert messages" ON public.contact_messages;
DROP POLICY IF EXISTS "Anyone can submit feedback" ON public.feedback;

DROP POLICY IF EXISTS "Anyone can insert orders" ON public.refreshment_orders;
CREATE POLICY "Anyone can place valid orders" ON public.refreshment_orders FOR INSERT TO anon, authenticated
WITH CHECK (
  char_length(trim(user_name)) BETWEEN 2 AND 120
  AND char_length(phone_number) BETWEEN 7 AND 20
  AND char_length(team_id) BETWEEN 1 AND 40
  AND total_amount >= 0 AND total_amount < 100000
  AND jsonb_typeof(items) = 'array'
);