CREATE OR REPLACE FUNCTION public.override_member_change_request(_id uuid, _reason text, _txn_verified boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE op text; res jsonb; n int;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RETURN jsonb_build_object('success', false, 'error', 'Only admins can override'); END IF;
  IF length(trim(COALESCE(_reason, ''))) < 5 THEN RETURN jsonb_build_object('success', false, 'error', 'Write a short reason (at least 5 characters) for skipping email confirmation'); END IF;
  SELECT email INTO op FROM auth.users WHERE id = auth.uid();
  BEGIN
    UPDATE public.member_change_confirmations
       SET status = 'confirmed', responded_at = now(), updated_at = now(),
           note = 'Overridden by coordinator ' || COALESCE(op, '?') || ': ' || left(trim(_reason), 300)
     WHERE request_id = _id AND status <> 'confirmed';
    GET DIAGNOSTICS n = ROW_COUNT;
    res := public.review_member_change_request(_id, true, trim(_reason), _txn_verified);
    IF NOT COALESCE((res->>'success')::boolean, false) THEN
      RAISE EXCEPTION USING MESSAGE = COALESCE(res->>'error', 'Could not apply'), ERRCODE = 'P0001';
    END IF;
  EXCEPTION WHEN SQLSTATE 'P0001' THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
  END;
  INSERT INTO public.admin_activity_log (actor_email, table_name, operation, row_key, old_data, new_data)
  VALUES (op, 'team_member_change_requests', 'OVERRIDE', res->>'team_id', NULL,
          jsonb_build_object('request_id', _id, 'reason', _reason, 'confirmations_skipped', n, 'changes', res->'changes'));
  RETURN res || jsonb_build_object('overridden', n);
END $$;
REVOKE ALL ON FUNCTION public.override_member_change_request(uuid, text, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.override_member_change_request(uuid, text, boolean) TO authenticated;