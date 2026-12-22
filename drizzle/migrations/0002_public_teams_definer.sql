ALTER VIEW public.public_teams SET (security_invoker = false);
GRANT SELECT ON public.public_teams TO anon, authenticated;