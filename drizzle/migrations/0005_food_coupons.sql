CREATE TABLE public.food_coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(12), 'hex'),
  meal text NOT NULL,
  member_id text NOT NULL,
  member_name text NOT NULL,
  member_email text,
  team_id text NOT NULL,
  team_name text,
  emailed_at timestamptz,
  redeemed_at timestamptz,
  redeemed_by text,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (member_id, meal)
);
GRANT SELECT, DELETE ON public.food_coupons TO authenticated;
GRANT ALL ON public.food_coupons TO service_role;
ALTER TABLE public.food_coupons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read coupons" ON public.food_coupons FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin') OR public.is_portal_staff('food'));
CREATE POLICY "Admins delete coupons" ON public.food_coupons FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER trg_log_food_coupons AFTER DELETE ON public.food_coupons FOR EACH ROW EXECUTE FUNCTION public.log_admin_activity();

CREATE OR REPLACE FUNCTION public.redeem_food_coupon(_token text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE c record; actor text := lower(coalesce(auth.jwt()->>'email',''));
BEGIN
  IF actor = '' OR NOT (public.has_role(auth.uid(),'admin') OR public.is_portal_staff('food')) THEN
    RETURN jsonb_build_object('status','denied');
  END IF;
  _token := lower(trim(regexp_replace(coalesce(_token,''), '^.*[?&]food=', '')));
  SELECT * INTO c FROM food_coupons WHERE token = _token FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status','invalid'); END IF;
  IF c.redeemed_at IS NOT NULL THEN
    RETURN jsonb_build_object('status','already','name',c.member_name,'member_id',c.member_id,'team_id',c.team_id,'team_name',c.team_name,'meal',c.meal,'redeemed_at',c.redeemed_at,'redeemed_by',c.redeemed_by);
  END IF;
  UPDATE food_coupons SET redeemed_at = now(), redeemed_by = actor WHERE id = c.id;
  INSERT INTO admin_activity_log(actor_email, table_name, operation, row_key, old_data, new_data)
  VALUES (actor, 'food_coupons', 'REDEEM', c.member_id, NULL, jsonb_build_object('meal', c.meal, 'team_id', c.team_id));
  RETURN jsonb_build_object('status','ok','name',c.member_name,'member_id',c.member_id,'team_id',c.team_id,'team_name',c.team_name,'meal',c.meal,'redeemed_at',now());
END $$;
REVOKE ALL ON FUNCTION public.redeem_food_coupon(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_food_coupon(text) TO authenticated;