CREATE OR REPLACE FUNCTION public.begin_team_submission(p_team_id text,p_passcode text,p_file_name text,p_file_size bigint,p_file_type text,p_sha256 text,p_idempotency_key text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t public.teams%ROWTYPE; s public.team_submissions%ROWTYPE; cfg jsonb; deadline timestamptz; grace integer;
BEGIN
SELECT * INTO t FROM public.teams WHERE team_id=upper(trim(p_team_id)) AND passcode=trim(p_passcode) FOR UPDATE;
IF NOT FOUND THEN RETURN jsonb_build_object('success',false,'code','auth','error','Invalid Team ID or passcode'); END IF;
IF p_file_size IS NULL OR p_file_size<=0 OR p_file_size>5*1024*1024 THEN RETURN jsonb_build_object('success',false,'code','size','error','File must be 5 MB or smaller'); END IF;
SELECT value INTO cfg FROM public.site_settings WHERE key='submissions';
deadline:=nullif(cfg->>'deadline','')::timestamptz; grace:=coalesce((cfg->>'grace_seconds')::integer,900);
SELECT * INTO s FROM public.team_submissions WHERE team_id=t.team_id AND status='submitted' LIMIT 1;
IF FOUND THEN RETURN jsonb_build_object('success',true,'already_submitted',true,'submission_id',s.id,'team_id',t.team_id,'team_name',t.team_name); END IF;
IF NOT coalesce((cfg->>'open')::boolean,true) THEN RETURN jsonb_build_object('success',false,'code','closed','error',coalesce(cfg->>'closed_message','Submissions are currently closed.')); END IF;
IF p_idempotency_key IS NOT NULL THEN
SELECT * INTO s FROM public.team_submissions WHERE team_id=t.team_id AND idempotency_key=p_idempotency_key ORDER BY started_at DESC LIMIT 1 FOR UPDATE;
IF FOUND THEN
IF s.file_sha256 IS DISTINCT FROM p_sha256 THEN RETURN jsonb_build_object('success',false,'code','integrity','error','Retry with the original selected file, or ask the coordinator to clear this attempt.'); END IF;
IF deadline IS NOT NULL AND (s.started_at>deadline OR now()>deadline+make_interval(secs=>grace)) THEN RETURN jsonb_build_object('success',false,'code','late','error','The submission deadline and recovery period have passed.'); END IF;
UPDATE public.team_submissions SET status='uploading',error=NULL WHERE id=s.id;
RETURN jsonb_build_object('success',true,'submission_id',s.id,'team_id',t.team_id,'team_name',t.team_name,'status','uploading','resumed',true);
END IF;
END IF;
IF deadline IS NOT NULL AND now()>deadline THEN RETURN jsonb_build_object('success',false,'code','late','error','The submission deadline has passed.'); END IF;
SELECT * INTO s FROM public.team_submissions WHERE team_id=t.team_id AND status='uploading' ORDER BY started_at DESC LIMIT 1 FOR UPDATE;
IF FOUND THEN
IF s.started_at>now()-interval '10 minutes' THEN RETURN jsonb_build_object('success',false,'code','in_progress','retryable',true,'error','Another upload is processing for this team. Wait before retrying.'); END IF;
UPDATE public.team_submissions SET status='failed',error='Replaced stale upload attempt' WHERE id=s.id;
END IF;
INSERT INTO public.team_submissions(team_id,team_name,file_name,file_size,file_type,file_sha256,status,idempotency_key,started_at) VALUES(t.team_id,t.team_name,p_file_name,p_file_size,p_file_type,p_sha256,'uploading',p_idempotency_key,now()) RETURNING * INTO s;
RETURN jsonb_build_object('success',true,'submission_id',s.id,'team_id',t.team_id,'team_name',t.team_name,'status','uploading','resumed',false);
END $$;
REVOKE ALL ON FUNCTION public.begin_team_submission(text,text,text,bigint,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.begin_team_submission(text,text,text,bigint,text,text,text) TO service_role;