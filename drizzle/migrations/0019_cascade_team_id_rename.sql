CREATE OR REPLACE FUNCTION public.cascade_team_id_rename()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o text := OLD.team_id; n text := NEW.team_id;
BEGIN
  IF o IS NOT DISTINCT FROM n THEN RETURN NEW; END IF;
  UPDATE public.member_credentials
     SET team_id = n,
         member_id = CASE WHEN member_id LIKE o || '%' THEN n || substr(member_id, length(o) + 1) ELSE member_id END,
         updated_at = now()
   WHERE team_id = o;
  UPDATE public.food_coupons SET team_id = n,
         member_id = CASE WHEN member_id LIKE o || '%' THEN n || substr(member_id, length(o) + 1) ELSE member_id END
   WHERE team_id = o;
  UPDATE public.team_submissions SET team_id = n WHERE team_id = o;
  UPDATE public.feedback SET team_id = n WHERE team_id = o;
  UPDATE public.refreshment_orders SET team_id = n WHERE team_id = o;
  UPDATE public.member_change_confirmations SET team_id = n WHERE team_id = o;
  UPDATE public.evaluation_change_log SET team_id = n WHERE team_id = o;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_cascade_team_id_rename ON public.teams;
CREATE TRIGGER trg_cascade_team_id_rename AFTER UPDATE OF team_id ON public.teams
FOR EACH ROW EXECUTE FUNCTION public.cascade_team_id_rename();