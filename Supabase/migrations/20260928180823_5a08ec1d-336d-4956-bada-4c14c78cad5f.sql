REVOKE EXECUTE ON FUNCTION public.evaluator_submissions() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.save_coded_evaluation(text,jsonb,text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.ensure_submission_codes() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.regenerate_submission_codes() FROM PUBLIC, anon;