-- ==============================================================================
-- TUS RAÍCES MX - MIGRACIÓN 003: ALINEACIÓN RLS DE GALERÍA, PERFILES Y URLs
-- ==============================================================================

-- 1. Alinear product_media: INSERT/UPDATE para admin y agente, DELETE exclusivo admin
DROP POLICY IF EXISTS "Admins and agents can manage media" ON public.product_media;
DROP POLICY IF EXISTS "Admins and agents can insert product media" ON public.product_media;
DROP POLICY IF EXISTS "Admins and agents can update product media" ON public.product_media;
DROP POLICY IF EXISTS "Only admins can delete product media" ON public.product_media;

CREATE POLICY "Admins and agents can insert product media"
  ON public.product_media FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_or_agent());

CREATE POLICY "Admins and agents can update product media"
  ON public.product_media FOR UPDATE TO authenticated
  USING (public.is_admin_or_agent())
  WITH CHECK (public.is_admin_or_agent());

CREATE POLICY "Only admins can delete product media"
  ON public.product_media FOR DELETE TO authenticated
  USING (public.is_admin());

-- 2. Proteger inmutabilidad de email y created_at en user_profiles para no-admins
CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.role <> 'cliente' AND auth.role() <> 'service_role' AND NOT public.is_admin() THEN
      RAISE EXCEPTION 'Operación prohibida: no puedes asignarte un rol privilegiado al registrarte.';
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF auth.role() <> 'service_role' AND NOT public.is_admin() THEN
      IF NEW.role IS DISTINCT FROM OLD.role THEN
        RAISE EXCEPTION 'Operación prohibida: no tienes permiso para modificar roles.';
      END IF;
      IF NEW.email IS DISTINCT FROM OLD.email OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
        RAISE EXCEPTION 'Operación prohibida: no tienes permiso para alterar campos protegidos del perfil.';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- 3. Restricción CHECK de URLs seguras en products y product_media (anti-javascript:)
ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS chk_products_safe_image_url;
ALTER TABLE public.products
  ADD CONSTRAINT chk_products_safe_image_url
  CHECK (
    main_image_url IS NULL
    OR main_image_url = ''
    OR main_image_url ~ '^(/images/|https://)'
  );

ALTER TABLE public.product_media
  DROP CONSTRAINT IF EXISTS chk_product_media_safe_url;
ALTER TABLE public.product_media
  ADD CONSTRAINT chk_product_media_safe_url
  CHECK (
    media_url ~ '^(/images/|https://)'
  );
