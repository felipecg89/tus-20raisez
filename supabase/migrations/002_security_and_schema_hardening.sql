-- ==============================================================================
-- TUS RAÍCES MX - MIGRACIÓN 002: ENDURECIMIENTO ADICIONAL RLS, STORAGE Y SCHEMA
-- ==============================================================================

-- 1. Asegurar columna storage_path en product_media
ALTER TABLE public.product_media
  ADD COLUMN IF NOT EXISTS storage_path TEXT;

-- 2. Endurecer trigger anti-escalamiento también en INSERT directo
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
  ELSIF TG_OP = 'UPDATE' AND NEW.role IS DISTINCT FROM OLD.role THEN
    IF auth.role() <> 'service_role' AND NOT public.is_admin() THEN
      RAISE EXCEPTION 'Operación prohibida: no tienes permiso para modificar roles.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON public.user_profiles;
CREATE TRIGGER trg_prevent_role_escalation
  BEFORE INSERT OR UPDATE ON public.user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_role_escalation();

-- 3. Endurecer INSERT anónimo en contact_messages (forzar read=false y formato de email)
DROP POLICY IF EXISTS "Anyone can insert contact message" ON public.contact_messages;
CREATE POLICY "Anyone can insert contact message"
  ON public.contact_messages FOR INSERT TO anon, authenticated
  WITH CHECK (
    COALESCE(read, false) = false
    AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  );

-- 4. Impedir que anon lea borradores (published = false) en legal_articles y restringir DELETE solo a admin
DROP POLICY IF EXISTS "Public read legal articles" ON public.legal_articles;
DROP POLICY IF EXISTS "Public read published legal articles" ON public.legal_articles;
DROP POLICY IF EXISTS "Admins can manage legal articles" ON public.legal_articles;
DROP POLICY IF EXISTS "Admins and agents can insert legal articles" ON public.legal_articles;
DROP POLICY IF EXISTS "Admins and agents can update legal articles" ON public.legal_articles;
DROP POLICY IF EXISTS "Only admins can delete legal articles" ON public.legal_articles;

CREATE POLICY "Public read published legal articles"
  ON public.legal_articles FOR SELECT TO anon, authenticated
  USING (published = true OR public.is_admin_or_agent());

CREATE POLICY "Admins and agents can insert legal articles"
  ON public.legal_articles FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_or_agent());

CREATE POLICY "Admins and agents can update legal articles"
  ON public.legal_articles FOR UPDATE TO authenticated
  USING (public.is_admin_or_agent())
  WITH CHECK (public.is_admin_or_agent());

CREATE POLICY "Only admins can delete legal articles"
  ON public.legal_articles FOR DELETE TO authenticated
  USING (public.is_admin());

-- 5. Alinear site_content: INSERT/UPDATE para admin/agente, DELETE exclusivo admin
DROP POLICY IF EXISTS "Admins can manage site content" ON public.site_content;
DROP POLICY IF EXISTS "Admins and agents can insert site content" ON public.site_content;
DROP POLICY IF EXISTS "Admins and agents can update site content" ON public.site_content;
DROP POLICY IF EXISTS "Only admins can delete site content" ON public.site_content;

CREATE POLICY "Admins and agents can insert site content"
  ON public.site_content FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_or_agent());

CREATE POLICY "Admins and agents can update site content"
  ON public.site_content FOR UPDATE TO authenticated
  USING (public.is_admin_or_agent())
  WITH CHECK (public.is_admin_or_agent());

CREATE POLICY "Only admins can delete site content"
  ON public.site_content FOR DELETE TO authenticated
  USING (public.is_admin());

-- 6. Endurecimiento de bucket y rutas seguras en Supabase Storage
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images',
  'product-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "Permitir lectura publica de product-images" ON storage.objects;
DROP POLICY IF EXISTS "Restringir subida a admin y agentes" ON storage.objects;
DROP POLICY IF EXISTS "Restringir modificacion y borrado a admin" ON storage.objects;
DROP POLICY IF EXISTS "Restringir eliminacion a admin" ON storage.objects;

CREATE POLICY "Permitir lectura publica de product-images"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'product-images'
    AND name ~ '^products/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$'
  );

CREATE POLICY "Restringir subida a admin y agentes"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] = 'products'
    AND name ~ '^products/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$'
    AND position('..' in name) = 0
    AND (public.is_admin_or_agent() OR auth.role() = 'service_role')
  );

CREATE POLICY "Restringir modificacion y borrado a admin"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'product-images'
    AND name ~ '^products/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$'
    AND (public.is_admin() OR auth.role() = 'service_role')
  );

CREATE POLICY "Restringir eliminacion a admin"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'product-images'
    AND name ~ '^products/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$'
    AND position('..' in name) = 0
    AND (public.is_admin_or_agent() OR auth.role() = 'service_role')
  );
