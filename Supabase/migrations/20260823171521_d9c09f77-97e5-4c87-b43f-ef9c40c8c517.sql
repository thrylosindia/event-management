CREATE TABLE IF NOT EXISTS public.courses (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

GRANT SELECT ON public.courses TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.courses TO authenticated;
GRANT ALL ON public.courses TO service_role;

ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view courses" ON public.courses FOR SELECT TO public USING (true);
CREATE POLICY "Admins can insert courses" ON public.courses FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Admins can update courses" ON public.courses FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Admins can delete courses" ON public.courses FOR DELETE TO public USING (true);

INSERT INTO public.courses (name, display_order) VALUES
  ('B.Tech', 0), ('BCA', 1), ('BBA', 2), ('B.Sc', 3), ('MBA', 4), ('MCA', 5)
ON CONFLICT (name) DO NOTHING;