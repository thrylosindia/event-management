ALTER TABLE public.announcements ADD COLUMN IF NOT EXISTS archived boolean NOT NULL DEFAULT false;
ALTER TABLE public.announcements ADD COLUMN IF NOT EXISTS link_url text;
ALTER TABLE public.announcements ADD COLUMN IF NOT EXISTS link_label text;