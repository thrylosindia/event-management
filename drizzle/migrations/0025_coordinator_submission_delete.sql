CREATE OR REPLACE FUNCTION public.admin_delete_team_submission(_team_id text, _reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t public.teams%ROWTYPE; old_rows jsonb; n integer;
BEGIN
IF NOT public.has_role(auth.uid(),'admin') THEN RETURN jsonb_build_object('success',false,'error','Only coordinators can delete submissions'); END IF;
IF length(trim(coalesce(_reason,''))) < 5 THEN RETURN jsonb_build_object('success',false,'error','Enter a reason of at least 5 characters'); END IF;
SELECT * INTO t FROM public.teams WHERE team_id=upper(trim(_team_id)) FOR UPDATE;
IF NOT FOUND THEN RETURN jsonb_build_object('success',false,'error','Team not found'); END IF;
IF EXISTS(SELECT 1 FROM public.team_submissions WHERE team_id=t.team_id AND status='uploading' AND started_at>now()-interval '15 minutes') THEN RETURN jsonb_build_object('success',false,'error','An upload is still processing. Please wait before deleting it'); END IF;
SELECT jsonb_agg(jsonb_build_object('id',id,'file_name',file_name,'status',status,'uploaded_at',uploaded_at)) INTO old_rows FROM public.team_submissions WHERE team_id=t.team_id;
IF old_rows IS NULL THEN RETURN jsonb_build_object('success',false,'error','No submission exists for this team'); END IF;
DELETE FROM public.team_submissions WHERE team_id=t.team_id;
GET DIAGNOSTICS n=ROW_COUNT;
INSERT INTO public.admin_activity_log(actor_email,table_name,operation,row_key,old_data,new_data) VALUES(auth.jwt()->>'email','team_submissions','DELETE',t.team_id,old_rows,jsonb_build_object('reason',left(trim(_reason),500),'deleted_attempts',n));
RETURN jsonb_build_object('success',true,'deleted',n,'team_id',t.team_id);
END $$;
REVOKE ALL ON FUNCTION public.admin_delete_team_submission(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_team_submission(text,text) TO authenticated,service_role;