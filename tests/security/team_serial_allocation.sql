-- Rollback-only regression: overlapping provisional IDs must be replaced
-- inside INSERT; no participant or audit records survive this transaction.
BEGIN;
DO $$
DECLARE first_id text; second_id text; first_serial bigint; second_serial bigint;
BEGIN
  INSERT INTO public.teams (team_id, team_name, team_leader, member_details)
  VALUES ('AARAMBHTT079', 'Serial regression first', 'Rehearsal leader',
    '[{"name":"Rehearsal leader","role":"leader","university_choice":"other","university_name":"Rehearsal","roll":"serial-test-first-1"},{"name":"Rehearsal member","university_choice":"other","university_name":"Rehearsal","roll":"serial-test-first-2"}]')
  RETURNING team_id INTO first_id;
  INSERT INTO public.teams (team_id, team_name, team_leader, member_details)
  VALUES ('AARAMBHTT079', 'Serial regression second', 'Rehearsal leader',
    '[{"name":"Rehearsal leader","role":"leader","university_choice":"other","university_name":"Rehearsal","roll":"serial-test-second-1"},{"name":"Rehearsal member","university_choice":"other","university_name":"Rehearsal","roll":"serial-test-second-2"}]')
  RETURNING team_id INTO second_id;
  first_serial := (regexp_match(first_id, '(\d+)$'))[1]::bigint;
  second_serial := (regexp_match(second_id, '(\d+)$'))[1]::bigint;
  IF first_id = second_id OR first_serial = second_serial THEN
    RAISE EXCEPTION 'Two registrations were allocated the same serial';
  END IF;
  RAISE NOTICE 'PASS: duplicate provisional IDs receive distinct authoritative serials';
END $$;
ROLLBACK;