CREATE TABLE public.site_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  button_label text NOT NULL DEFAULT 'Download',
  file_url text,
  file_name text,
  active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.site_resources TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_resources TO authenticated;
GRANT ALL ON public.site_resources TO service_role;

ALTER TABLE public.site_resources ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active resources"
  ON public.site_resources FOR SELECT
  USING (active = true OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins manage resources"
  ON public.site_resources FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_site_resources_updated_at
  BEFORE UPDATE ON public.site_resources
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_site_resources_order ON public.site_resources (active, display_order);

CREATE TABLE public.qr_regeneration_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_email text NOT NULL,
  regenerated_count integer NOT NULL DEFAULT 0,
  emails_sent integer NOT NULL DEFAULT 0,
  emails_failed integer NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.qr_regeneration_log TO authenticated;
GRANT ALL ON public.qr_regeneration_log TO service_role;

ALTER TABLE public.qr_regeneration_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view qr regeneration log"
  ON public.qr_regeneration_log FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins write qr regeneration log"
  ON public.qr_regeneration_log FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.site_resources (title, description, button_label, file_url, file_name, display_order)
VALUES ('Rules & Guidelines', 'Read the official rules before finalizing your project for AARAMBHATHON 2.0', 'View Rules', '/helpbook.pdf', 'helpbook.pdf', 1);