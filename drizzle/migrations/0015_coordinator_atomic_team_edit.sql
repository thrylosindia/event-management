CREATE OR REPLACE FUNCTION public.sync_public_member_details() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 NEW.public_member_details := CASE WHEN jsonb_typeof(NEW.member_details)='array' THEN coalesce((SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object('name',e->>'name','role',e->>'role','roll',e->>'roll','course',e->>'course','branch',e->>'branch','year',e->>'year','university_name',e->>'university_name','university_choice',e->>'university_choice','photo_url',e->>'photo_url','avatar_url',e->>'avatar_url'))) FROM jsonb_array_elements(NEW.member_details) e),'[]'::jsonb) ELSE '[]'::jsonb END;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.coordinator_update_team(_id uuid, _expected_updated_at timestamptz, _details jsonb, _members jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t public.teams%ROWTYPE; m jsonb; old_m jsonb; c public.member_credentials%ROWTYPE; mid text; ids text[] := ARRAY[]::text[]; cleaned jsonb := '[]'::jsonb; idx int := 0; lead jsonb;
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Administrator access required' USING ERRCODE='42501'; END IF;
 SELECT * INTO t FROM public.teams WHERE id=_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Team not found'; END IF;
 IF t.updated_at IS DISTINCT FROM _expected_updated_at THEN RAISE EXCEPTION 'This team was updated by another coordinator. Reopen the editor and try again.'; END IF;
 IF jsonb_typeof(_members) IS DISTINCT FROM 'array' OR jsonb_array_length(_members)=0 THEN RAISE EXCEPTION 'At least one member is required'; END IF;
 IF nullif(trim(_details->>'team_name'),'') IS NULL THEN RAISE EXCEPTION 'Team name is required'; END IF;
 IF (SELECT count(*) FROM jsonb_array_elements(_members) e WHERE e->>'role'='leader')<>1 OR _members->0->>'role'<>'leader' THEN RAISE EXCEPTION 'Select exactly one leader'; END IF;
 UPDATE public.member_credentials SET member_index=member_index+100000 WHERE team_id=t.team_id;
 FOR m IN SELECT value FROM jsonb_array_elements(_members) LOOP
  idx := idx+1;
  IF nullif(trim(m->>'name'),'') IS NULL THEN RAISE EXCEPTION 'Every member needs a name'; END IF;
  mid := nullif(m->>'member_id','');
  IF mid IS NOT NULL THEN
   SELECT * INTO c FROM public.member_credentials WHERE member_id=mid AND team_id=t.team_id FOR UPDATE;
   IF NOT FOUND OR mid=ANY(ids) THEN RAISE EXCEPTION 'Invalid or duplicate member identity'; END IF;
  ELSE
   c := NULL;
  END IF;
  SELECT value INTO old_m FROM jsonb_array_elements(coalesce(t.member_details,'[]'::jsonb)) WITH ORDINALITY a(value,n) WHERE value->>'member_id'=mid OR (mid IS NOT NULL AND n=c.member_index-100000) LIMIT 1;
  IF m->>'university_choice' IS DISTINCT FROM old_m->>'university_choice' OR m->>'university_name' IS DISTINCT FROM old_m->>'university_name' OR m->>'roll' IS DISTINCT FROM old_m->>'roll' OR mid IS NULL THEN
   IF m->>'university_choice'='kr' AND coalesce(m->>'roll','') !~ '^26[0-9]{8}$' THEN RAISE EXCEPTION 'KR Mangalam roll number must be 10 digits starting with 26'; END IF;
   IF m->>'university_choice'='other' AND (nullif(trim(m->>'university_name'),'') IS NULL OR nullif(trim(m->>'roll'),'') IS NULL) THEN RAISE EXCEPTION 'University name and roll number are required'; END IF;
   IF coalesce(m->>'university_choice','') NOT IN ('kr','other') THEN RAISE EXCEPTION 'Select a university'; END IF;
  END IF;
  IF m->>'university_choice'='kr' THEN m := jsonb_set(m,'{university_name}','"KR Mangalam University"'::jsonb); END IF;
  IF mid IS NULL THEN
   INSERT INTO public.member_credentials(team_id,member_index,member_id,member_name,member_email,member_roll,member_photo_url) VALUES(t.team_id,idx,'',trim(m->>'name'),nullif(trim(m->>'email'),''),nullif(trim(m->>'roll'),''),nullif(m->>'photo_url','')) RETURNING member_id INTO mid;
  ELSE
   UPDATE public.member_credentials SET member_index=idx,member_name=trim(m->>'name'),member_email=nullif(trim(m->>'email'),''),member_roll=nullif(trim(m->>'roll'),''),member_photo_url=nullif(m->>'photo_url',''),updated_at=now() WHERE member_id=mid AND team_id=t.team_id;
  END IF;
  ids := array_append(ids,mid);
  cleaned := cleaned || jsonb_build_array((m - 'id_card_url') || jsonb_build_object('member_id',mid,'name',trim(m->>'name')));
  UPDATE public.attendance_records SET member_name=trim(m->>'name') WHERE member_id=mid AND team_id=t.team_id;
  UPDATE public.food_coupons SET member_name=trim(m->>'name'),member_email=nullif(trim(m->>'email'),'') WHERE member_id=mid AND team_id=t.team_id;
 END LOOP;
 DELETE FROM public.member_credentials WHERE team_id=t.team_id AND NOT (member_id=ANY(ids));
 lead := cleaned->0;
 UPDATE public.teams SET team_name=trim(_details->>'team_name'),team_leader=lead->>'name',leader_email=nullif(trim(lead->>'email'),''),leader_phone=nullif(trim(lead->>'phone'),''),leader_roll=nullif(trim(lead->>'roll'),''),member_details=cleaned,team_members=ARRAY(SELECT e->>'name' FROM jsonb_array_elements(cleaned) e),team_logo_url=nullif(_details->>'team_logo_url',''),winner_photo_url=nullif(_details->>'winner_photo_url',''),is_finalist=coalesce((_details->>'is_finalist')::boolean,false),is_winner=coalesce((_details->>'is_winner')::boolean,false),winner_rank=nullif(_details->>'winner_rank','')::int,result_grade=nullif(_details->>'result_grade',''),room_number=CASE WHEN coalesce((_details->>'is_finalist')::boolean,false) THEN nullif(trim(_details->>'room_number'),'') ELSE NULL END,payment_transaction_id=nullif(trim(_details->>'payment_transaction_id'),''),payment_note=nullif(trim(_details->>'payment_note'),''),payment_amount=coalesce(nullif(_details->>'payment_amount','')::int,0),payment_status=coalesce(_details->>'payment_status','pending') WHERE id=_id;
 UPDATE public.food_coupons SET team_name=trim(_details->>'team_name') WHERE team_id=t.team_id;
 RETURN jsonb_build_object('saved',true,'team_id',t.team_id);
END $$;
REVOKE ALL ON FUNCTION public.coordinator_update_team(uuid,timestamptz,jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.coordinator_update_team(uuid,timestamptz,jsonb,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.coordinator_update_team(uuid,timestamptz,jsonb,jsonb) TO service_role;
UPDATE public.teams SET member_details=member_details WHERE member_details IS NOT NULL;