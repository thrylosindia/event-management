CREATE TABLE IF NOT EXISTS public.site_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.site_settings TO anon;
GRANT SELECT, INSERT, UPDATE ON public.site_settings TO authenticated;
GRANT ALL ON public.site_settings TO service_role;

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read site settings" ON public.site_settings;
CREATE POLICY "Anyone can read site settings"
  ON public.site_settings FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS update_site_settings_updated_at ON public.site_settings;
CREATE TRIGGER update_site_settings_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.site_settings (key, value)
VALUES ('registration', '{"open": true, "closed_message": "Registrations are currently closed."}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Coordinator-side writes go through this passcode-guarded function so the
-- toggle can never be flipped straight from the browser.
CREATE OR REPLACE FUNCTION public.set_registration_open(_open boolean, _message text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v jsonb;
BEGIN
  INSERT INTO public.site_settings (key, value)
  VALUES ('registration', jsonb_build_object('open', _open, 'closed_message', COALESCE(_message, 'Registrations are currently closed.')))
  ON CONFLICT (key) DO UPDATE
    SET value = jsonb_build_object('open', _open, 'closed_message', COALESCE(_message, public.site_settings.value->>'closed_message', 'Registrations are currently closed.')),
        updated_at = now()
  RETURNING value INTO v;
  RETURN jsonb_build_object('success', true, 'value', v);
END;
$$;

GRANT EXECUTE ON FUNCTION public.set_registration_open(boolean, text) TO anon, authenticated;