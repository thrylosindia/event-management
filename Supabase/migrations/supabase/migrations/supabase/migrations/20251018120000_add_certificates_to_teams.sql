-- Add certificate_url and passcode to teams
-- This migration adds columns to store the certificate public URL and a passcode used to retrieve the certificate.

ALTER TABLE public.teams
  ADD COLUMN IF NOT EXISTS certificate_url TEXT,
  ADD COLUMN IF NOT EXISTS passcode TEXT;

-- Ensure updated_at trigger exists (project-level trigger assumed present)
-- If you don't have a trigger function `public.update_updated_at_column()`, ensure it's created by your earlier migrations.

-- Row Level Security: allow read access to certificate_url for everyone (so client can fetch certificate when given team_id+passcode)
-- If you want the certificate URL to be private, remove this policy and use signed URLs instead.

ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;

-- Allow anyone to select teams (we already had similar policy in other migrations but ensure certificate_url is visible)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy WHERE polname = 'Anyone can view teams'
  ) THEN
    CREATE POLICY "Anyone can view teams"
      ON public.teams
      FOR SELECT
      USING (true);
  END IF;
END$$;

-- Allow admins to insert/update/delete teams as before (assumes has_role function exists)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy WHERE polname = 'Admins can insert teams'
  ) THEN
    CREATE POLICY "Admins can insert teams"
      ON public.teams
      FOR INSERT
      WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policy WHERE polname = 'Admins can update teams'
  ) THEN
    CREATE POLICY "Admins can update teams"
      ON public.teams
      FOR UPDATE
      USING (has_role(auth.uid(), 'admin'::app_role));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policy WHERE polname = 'Admins can delete teams'
  ) THEN
    CREATE POLICY "Admins can delete teams"
      ON public.teams
      FOR DELETE
      USING (has_role(auth.uid(), 'admin'::app_role));
  END IF;
END$$;

-- Note: Supabase Storage buckets are not created via SQL migrations. Create a Storage bucket named 'certificates' in your Supabase project's Storage dashboard.
-- To make the bucket accessible via getPublicUrl(), set the bucket to public or configure appropriate policies. Alternatively, keep the bucket private and use signed URLs (recommended for private certificates).

-- Optionally, index passcode if you plan to query by it:
CREATE INDEX IF NOT EXISTS idx_teams_passcode ON public.teams (passcode);

-- Update existing rows: leave certificate_url null, generate placeholder passcodes for teams without one (optional)
-- Uncomment below if you want to auto-generate passcodes for existing teams
-- UPDATE public.teams SET passcode = UPPER(SUBSTR(md5(id::text), 1, 8)) WHERE passcode IS NULL;

-- Add trigger to update updated_at if not already present (assumes function exists)
-- CREATE TRIGGER update_teams_updated_at
--   BEFORE UPDATE ON public.teams
--   FOR EACH ROW
--   EXECUTE FUNCTION public.update_updated_at_column();
