DROP POLICY IF EXISTS "Anyone can upload submissions" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload team logos" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload theme icons" ON storage.objects;
CREATE POLICY "Admins upload submissions" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='submissions' AND public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins upload team logos" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='team-logos' AND public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins upload theme icons" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='theme-icons' AND public.has_role(auth.uid(),'admin'));