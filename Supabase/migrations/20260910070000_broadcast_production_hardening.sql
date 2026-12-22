-- Aarambhathon Live Broadcast production hardening.
-- Safe to run after the existing broadcast migrations.
-- This migration is intentionally additive/idempotent.

ALTER TABLE public.broadcast_cameras
  ADD COLUMN IF NOT EXISTS ndi_source_name text,
  ADD COLUMN IF NOT EXISTS device_name text,
  ADD COLUMN IF NOT EXISTS enabled boolean NOT NULL DEFAULT true;

ALTER TABLE public.broadcast_assets
  ADD COLUMN IF NOT EXISTS mime_type text,
  ADD COLUMN IF NOT EXISTS size_bytes bigint,
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.broadcast_graphics
  ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true;

ALTER TABLE public.broadcast_state
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

-- Bump the state version on every successful state update. This gives browser
-- sources a cheap monotonic change marker without polling.
CREATE OR REPLACE FUNCTION public.bump_broadcast_state_version()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.version := COALESCE(OLD.version, 0) + 1;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_broadcast_state_version ON public.broadcast_state;
CREATE TRIGGER trg_broadcast_state_version
BEFORE UPDATE ON public.broadcast_state
FOR EACH ROW EXECUTE FUNCTION public.bump_broadcast_state_version();

-- Broadcast staff management is deliberately a SECURITY DEFINER RPC so a
-- broadcast super director does not need the global admin role just to grant
-- another broadcast operator access.
CREATE OR REPLACE FUNCTION public.manage_broadcast_staff(
  _email text,
  _label text DEFAULT NULL,
  _role text DEFAULT 'director',
  _enabled boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  e text := lower(trim(_email));
  allowed_roles text[] := ARRAY['super','director','graphics','camera','coordinator','view'];
BEGIN
  IF NOT (public.has_broadcast_role(ARRAY['super']) OR public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'Only a broadcast super director can manage broadcast staff';
  END IF;

  IF e = '' OR _role <> ALL(allowed_roles) THEN
    RAISE EXCEPTION 'Invalid staff email or role';
  END IF;

  IF _enabled THEN
    INSERT INTO public.attendance_staff(email,label,portal,sections)
    VALUES (e, COALESCE(NULLIF(trim(_label),''), split_part(e,'@',1)), 'broadcast', ARRAY[_role]::text[])
    ON CONFLICT (lower(email)) DO UPDATE SET
      label = EXCLUDED.label,
      portal = 'broadcast',
      sections = EXCLUDED.sections;
  ELSE
    DELETE FROM public.attendance_staff
    WHERE lower(email) = e AND portal = 'broadcast';
  END IF;

  RETURN jsonb_build_object('ok', true, 'email', e, 'role', _role, 'enabled', _enabled);
END;
$$;

GRANT EXECUTE ON FUNCTION public.manage_broadcast_staff(text,text,text,boolean) TO authenticated;

-- Staff may read the broadcast tables through the existing role-aware policies.
-- Public read is retained only where the graphic browser sources need it.
CREATE INDEX IF NOT EXISTS idx_broadcast_cameras_slot ON public.broadcast_cameras(slot);
CREATE INDEX IF NOT EXISTS idx_broadcast_assets_kind ON public.broadcast_assets(kind);
CREATE INDEX IF NOT EXISTS idx_broadcast_graphics_template ON public.broadcast_graphics(template);
CREATE INDEX IF NOT EXISTS idx_broadcast_commands_pending_created
  ON public.broadcast_obs_commands(status, created_at)
  WHERE status = 'pending';

-- Atomic realtime state patch. This prevents two director tabs from overwriting
-- each other's nested changes when actions happen at nearly the same time.
CREATE OR REPLACE FUNCTION public.jsonb_deep_merge(_a jsonb, _b jsonb)
RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE
AS $$
DECLARE
  result jsonb := COALESCE(_a, '{}'::jsonb);
  k text;
  v jsonb;
BEGIN
  IF jsonb_typeof(_b) <> 'object' THEN RETURN _b; END IF;
  FOR k, v IN SELECT key, value FROM jsonb_each(_b) LOOP
    IF jsonb_typeof(result -> k) = 'object' AND jsonb_typeof(v) = 'object' THEN
      result := jsonb_set(result, ARRAY[k], public.jsonb_deep_merge(result -> k, v), true);
    ELSE
      result := jsonb_set(result, ARRAY[k], v, true);
    END IF;
  END LOOP;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.patch_broadcast_state(_patch jsonb, _actor text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  updated jsonb;
BEGIN
  IF NOT public.has_broadcast_role(ARRAY['super','director','graphics','camera','coordinator']) THEN
    RAISE EXCEPTION 'Not authorized for broadcast control';
  END IF;

  UPDATE public.broadcast_state
  SET state = public.jsonb_deep_merge(state, COALESCE(_patch, '{}'::jsonb)),
      updated_by = _actor
  WHERE id = 'live'
  RETURNING state INTO updated;

  IF updated IS NULL THEN
    RAISE EXCEPTION 'Broadcast state row is missing';
  END IF;

  RETURN updated;
END;
$$;

GRANT EXECUTE ON FUNCTION public.patch_broadcast_state(jsonb,text) TO authenticated;
