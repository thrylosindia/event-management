
REVOKE EXECUTE ON FUNCTION public.has_broadcast_role(text[]) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.is_broadcast_staff() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.has_broadcast_role(text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_broadcast_staff() TO authenticated;
