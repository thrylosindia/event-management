CREATE TABLE public.file_assets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 provider_file_id text UNIQUE,
 source_url text UNIQUE,
 name text NOT NULL DEFAULT 'document',
 private boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.file_assets TO authenticated;
GRANT ALL ON public.file_assets TO service_role;
ALTER TABLE public.file_assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY file_assets_admin_read ON public.file_assets FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE OR REPLACE FUNCTION public.validate_registration_university() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m jsonb; asset_id uuid;
BEGIN
 IF jsonb_typeof(NEW.member_details) IS DISTINCT FROM 'array' OR jsonb_array_length(NEW.member_details) < 2 THEN RAISE EXCEPTION 'At least two complete participants are required'; END IF;
 FOR m IN SELECT value FROM jsonb_array_elements(NEW.member_details) LOOP
  IF m->>'university_choice' = 'kr' THEN
   IF coalesce(m->>'roll','') !~ '^26[0-9]{8}$' THEN RAISE EXCEPTION 'KR Mangalam roll number must be 10 digits starting with 26'; END IF;
   IF m->>'university_name' IS DISTINCT FROM 'KR Mangalam University' THEN RAISE EXCEPTION 'Choose KR Mangalam University'; END IF;
  ELSIF m->>'university_choice' = 'other' THEN
   IF length(trim(coalesce(m->>'university_name',''))) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'University name is required'; END IF;
   IF length(trim(coalesce(m->>'roll',''))) = 0 THEN RAISE EXCEPTION 'Roll number is required'; END IF;
   IF coalesce(m->>'id_card_url','') !~ '^https://aarambhathon.in/files/[0-9a-f-]{36}$' THEN RAISE EXCEPTION 'Student ID card upload is required'; END IF;
   asset_id := split_part(m->>'id_card_url','/files/',2)::uuid;
   IF NOT EXISTS(SELECT 1 FROM public.file_assets WHERE id=asset_id AND private=true AND created_at > now()-interval '24 hours') THEN RAISE EXCEPTION 'Upload a valid student ID card'; END IF;
  ELSE RAISE EXCEPTION 'Select a university for each participant';
  END IF;
 END LOOP;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_registration_university BEFORE INSERT ON public.teams FOR EACH ROW EXECUTE FUNCTION public.validate_registration_university();
COMMENT ON TABLE public.file_assets IS 'Server-only provider mapping for branded file URLs. Student IDs are private and accessible only to authenticated admins.';