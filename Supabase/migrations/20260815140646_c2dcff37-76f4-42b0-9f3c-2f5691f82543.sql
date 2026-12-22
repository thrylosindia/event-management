ALTER TABLE public.attendance_staff
  ADD COLUMN IF NOT EXISTS portal text NOT NULL DEFAULT 'attendance';

CREATE OR REPLACE FUNCTION public.is_attendance_staff(_email text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.attendance_staff
    WHERE lower(email) = lower(trim(_email))
  );
$$;