CREATE OR REPLACE FUNCTION public.allocate_registration_team_id() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- The allocation and insert share this transaction. The advisory lock in
  -- next_team_id stays held until commit, including while another insert waits.
  NEW.team_id := public.next_team_id(NEW.team_name);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.allocate_registration_team_id() FROM PUBLIC;
CREATE TRIGGER trg_allocate_registration_team_id BEFORE INSERT ON public.teams FOR EACH ROW EXECUTE FUNCTION public.allocate_registration_team_id();
COMMENT ON FUNCTION public.next_team_id(text) IS 'Provisional preview only; the BEFORE INSERT trigger allocates the authoritative gap-filling serial under the transaction lock. Never treat a standalone preview as a reservation.';