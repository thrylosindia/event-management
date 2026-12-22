DO $$
DECLARE c record; r record; match text[]; raw text; provider_id text; file_name text;
BEGIN
 FOR c IN SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public' AND table_name <> 'file_assets' AND data_type IN ('text','jsonb') AND (column_name LIKE '%url%' OR column_name LIKE '%file_id%' OR column_name IN ('member_details','public_member_details','payload','state','value','metadata')) LOOP
  FOR r IN EXECUTE format('SELECT %I::text AS value FROM public.%I WHERE %I IS NOT NULL',c.column_name,c.table_name,c.column_name) LOOP
   FOR match IN SELECT regexp_matches(r.value, 'https://[^"<>\s]+', 'g') LOOP
    raw := replace(match[1],'&amp;','&');
    IF raw LIKE '%/functions/v1/telegram-file?%' OR raw LIKE '%/api/file?%' THEN
     provider_id := substring(raw FROM '[?&]id=([A-Za-z0-9_-]+)');
     IF provider_id IS NOT NULL THEN
      INSERT INTO public.file_assets(id,provider_file_id,name,private) VALUES(extensions.uuid_generate_v5('4d276a86-0de9-4e38-9b92-b71c793949de'::uuid,provider_id),provider_id,'document',false) ON CONFLICT DO NOTHING;
     END IF;
    ELSIF raw NOT LIKE 'https://aarambhathon.in/files/%' AND (c.column_name LIKE '%url%' OR raw LIKE '%/storage/v1/object/%') THEN
     INSERT INTO public.file_assets(id,source_url,name,private) VALUES(extensions.uuid_generate_v5('4d276a86-0de9-4e38-9b92-b71c793949de'::uuid,raw),raw,'document',false) ON CONFLICT DO NOTHING;
    END IF;
   END LOOP;
  END LOOP;
 END LOOP;
END $$;