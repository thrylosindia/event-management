REVOKE EXECUTE ON FUNCTION public.reset_event_data(text, text) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.backfill_result_totals_and_grades() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.reset_event_data(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.backfill_result_totals_and_grades() TO authenticated;