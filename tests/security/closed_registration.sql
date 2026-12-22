-- Regression: when registration is switched off, a visitor's team insert is rejected.
-- The block always ends with an exception, so every change (including the switch) is rolled back.
-- Expected output: "ROLLBACK_MARKER result=PASS". Run with an admin database connection.
DO $$
DECLARE ok boolean := false;
BEGIN
  UPDATE public.site_settings SET value = jsonb_set(value, '{open}', 'false') WHERE key = 'registration';
  BEGIN
    SET LOCAL ROLE anon;
    INSERT INTO public.teams (team_id, team_name, team_leader, payment_status) VALUES ('ZZCLOSED1', 'Closed test', 'Tester', 'pending');
  EXCEPTION WHEN insufficient_privilege THEN ok := true;
  END;
  RESET ROLE;
  RAISE EXCEPTION 'ROLLBACK_MARKER result=%', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END;
END $$;
