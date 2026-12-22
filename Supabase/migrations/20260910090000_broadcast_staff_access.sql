-- Aarambhathon Broadcast Staff Access
-- Dedicated broadcast allow-list. This intentionally does NOT reuse
-- attendance_staff because that table has a single-row-per-email constraint.

CREATE TABLE IF NOT EXISTS public.broadcast_staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  label text,
  role text NOT NULL DEFAULT 'director',
  enabled boolean NOT NULL DEFAULT true,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT broadcast_staff_role_check CHECK (role IN ('super','director','graphics','camera','coordinator','view'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_broadcast_staff_email
  ON public.broadcast_staff (lower(email));
CREATE INDEX IF NOT EXISTS idx_broadcast_staff_enabled_email
  ON public.broadcast_staff (enabled, lower(email));

ALTER TABLE public.broadcast_staff ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.broadcast_staff TO authenticated;
GRANT ALL ON public.broadcast_staff TO service_role;

DROP POLICY IF EXISTS "broadcast staff admin read" ON public.broadcast_staff;
CREATE POLICY "broadcast staff admin read" ON public.broadcast_staff
FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.is_portal_staff('coordinator'));

DROP POLICY IF EXISTS "broadcast staff admin insert" ON public.broadcast_staff;
CREATE POLICY "broadcast staff admin insert" ON public.broadcast_staff
FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.is_portal_staff('coordinator'));

DROP POLICY IF EXISTS "broadcast staff admin update" ON public.broadcast_staff;
CREATE POLICY "broadcast staff admin update" ON public.broadcast_staff
FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.is_portal_staff('coordinator'))
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.is_portal_staff('coordinator'));

DROP POLICY IF EXISTS "broadcast staff admin delete" ON public.broadcast_staff;
CREATE POLICY "broadcast staff admin delete" ON public.broadcast_staff
FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.is_portal_staff('coordinator'));

DROP TRIGGER IF EXISTS trg_broadcast_staff_updated ON public.broadcast_staff;
CREATE TRIGGER trg_broadcast_staff_updated
BEFORE UPDATE ON public.broadcast_staff
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Existing coordinator/global-admin accounts must remain able to enter the broadcast portal.
-- The named root accounts are also seeded as super directors so they work even if they
-- do not have an attendance_staff row.
INSERT INTO public.broadcast_staff(email,label,role,enabled,created_by)
VALUES
  ('aarambhathon@gmail.com','Aarambhathon Admin','super',true,'system'),
  ('misterutsav@gmail.com','Mister Utsav','super',true,'system')
ON CONFLICT (lower(email)) DO UPDATE SET
  role='super', enabled=true;

-- Broadcast access checks. Global admins and coordinator portal staff retain full access;
-- dedicated broadcast staff receive only their assigned role.
CREATE OR REPLACE FUNCTION public.is_broadcast_staff()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.has_role(auth.uid(), 'admin')
      OR EXISTS (
        SELECT 1 FROM public.attendance_staff s
        WHERE lower(s.email) = lower(coalesce(auth.jwt() ->> 'email',''))
          AND s.portal = 'coordinator'
      )
      OR EXISTS (
        SELECT 1 FROM public.broadcast_staff b
        WHERE lower(b.email) = lower(coalesce(auth.jwt() ->> 'email',''))
          AND b.enabled
      )
$$;

CREATE OR REPLACE FUNCTION public.has_broadcast_role(_roles text[])
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.has_role(auth.uid(), 'admin')
      OR EXISTS (
        SELECT 1 FROM public.attendance_staff s
        WHERE lower(s.email) = lower(coalesce(auth.jwt() ->> 'email',''))
          AND s.portal = 'coordinator'
      )
      OR EXISTS (
        SELECT 1 FROM public.broadcast_staff b
        WHERE lower(b.email) = lower(coalesce(auth.jwt() ->> 'email',''))
          AND b.enabled
          AND (b.role = ANY(COALESCE(_roles, ARRAY[]::text[])) OR b.role = 'super')
      )
$$;

REVOKE EXECUTE ON FUNCTION public.has_broadcast_role(text[]) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.is_broadcast_staff() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.has_broadcast_role(text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_broadcast_staff() TO authenticated;

-- One safe management RPC for the coordinator dashboard and the broadcast staff tab.
CREATE OR REPLACE FUNCTION public.manage_broadcast_staff(
  _email text,
  _label text DEFAULT NULL,
  _role text DEFAULT 'director',
  _enabled boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  e text := lower(trim(coalesce(_email,'')));
  l text := nullif(trim(coalesce(_label,'')), '');
  r text := lower(trim(coalesce(_role,'director')));
  existing public.broadcast_staff%ROWTYPE;
  result public.broadcast_staff%ROWTYPE;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin') OR public.is_portal_staff('coordinator')) THEN
    RAISE EXCEPTION 'Only a coordinator or administrator can manage broadcast staff';
  END IF;

  IF e = '' OR position('@' in e) < 2 THEN
    RAISE EXCEPTION 'Enter a valid email address';
  END IF;
  IF r NOT IN ('super','director','graphics','camera','coordinator','view') THEN
    RAISE EXCEPTION 'Invalid broadcast role';
  END IF;

  SELECT * INTO existing FROM public.broadcast_staff WHERE lower(email)=e LIMIT 1;
  IF existing.id IS NULL THEN
    INSERT INTO public.broadcast_staff(email,label,role,enabled,created_by)
    VALUES (e, COALESCE(l, split_part(e,'@',1)), r, _enabled, auth.jwt()->>'email')
    RETURNING * INTO result;
  ELSE
    UPDATE public.broadcast_staff
       SET label=COALESCE(l, existing.label, split_part(e,'@',1)),
           role=r,
           enabled=_enabled
     WHERE id=existing.id
     RETURNING * INTO result;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'id', result.id,
    'email', result.email,
    'label', result.label,
    'role', result.role,
    'enabled', result.enabled
  );
END;
$$;
GRANT EXECUTE ON FUNCTION public.manage_broadcast_staff(text,text,text,boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_my_broadcast_access()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'allowed', public.is_broadcast_staff(),
    'role', COALESCE((SELECT b.role FROM public.broadcast_staff b WHERE lower(b.email)=lower(coalesce(auth.jwt()->>'email','')) AND b.enabled LIMIT 1), 'super'),
    'email', lower(coalesce(auth.jwt()->>'email',''))
  )
$$;
GRANT EXECUTE ON FUNCTION public.get_my_broadcast_access() TO authenticated;

-- Keep the old RPC name/function signature safe for installations that already have it.
-- Its implementation now uses the dedicated table, avoiding the attendance_staff unique-email trap.
CREATE OR REPLACE FUNCTION public.manage_broadcast_staff_legacy(
  _email text, _label text DEFAULT NULL, _role text DEFAULT 'director', _enabled boolean DEFAULT true
)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
  SELECT public.manage_broadcast_staff(_email,_label,_role,_enabled)
$$;
