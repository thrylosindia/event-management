REVOKE EXECUTE ON FUNCTION public.mark_member_attendance(text, boolean) FROM anon;
REVOKE EXECUTE ON FUNCTION public.mark_member_attendance(text, boolean, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.attendance_lookup_member(text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.set_registration_open(boolean, text) FROM anon;
NOTIFY pgrst, 'reload schema';