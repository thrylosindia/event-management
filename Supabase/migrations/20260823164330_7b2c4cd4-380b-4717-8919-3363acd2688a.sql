REVOKE EXECUTE ON FUNCTION public.is_portal_staff(text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.is_portal_staff(text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.my_staff_access() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.my_staff_access() TO authenticated;