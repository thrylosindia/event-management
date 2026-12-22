ALTER VIEW public.public_teams SET (security_invoker = false);
ALTER VIEW public.public_teams OWNER TO postgres;
REVOKE ALL ON public.public_teams FROM PUBLIC;
GRANT SELECT ON public.public_teams TO anon, authenticated;
GRANT ALL ON public.public_teams TO service_role;