DO $$
DECLARE r record; d text;
BEGIN
  FOR r IN SELECT p.oid FROM pg_proc p WHERE p.pronamespace='public'::regnamespace
    AND p.proname IN ('attendance_lookup_member','mark_member_attendance') AND p.prokind='f'
  LOOP
    d := pg_get_functiondef(r.oid);
    IF position('has_role(auth.uid(), ''admin'')' in d) > 0 THEN
      d := replace(d, 'NOT public.has_role(auth.uid(), ''admin'')',
        'NOT (public.has_role(auth.uid(), ''admin'') OR public.is_portal_staff(''attendance''))');
      EXECUTE d;
    END IF;
  END LOOP;
END $$;