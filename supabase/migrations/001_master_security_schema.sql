-- ==============================================================================
-- TUS RAÍCES MX - ESQUEMA MAESTRO UNIFICADO Y BLINDAJE DE SEGURIDAD (SUPABASE)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. TABLA USER_PROFILES
CREATE TABLE IF NOT EXISTS public.user_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'cliente' CHECK (role IN ('admin', 'agente', 'asesor', 'cliente')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_agent()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE id = auth.uid() AND role IN ('admin', 'agente')
  );
$$;

-- Trigger anti-escalamiento de privilegios (nadie puede cambiar su propio rol salvo admin o service_role)
CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF auth.role() <> 'service_role' AND NOT public.is_admin() THEN
      RAISE EXCEPTION 'Operación prohibida: no tienes permiso para modificar roles.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON public.user_profiles;
CREATE TRIGGER trg_prevent_role_escalation
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_role_escalation();

-- 2. TABLA PRODUCTS
CREATE TABLE IF NOT EXISTS public.products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    price NUMERIC NOT NULL CHECK (price > 0 AND price <= 100000000),
    city TEXT NOT NULL,
    state TEXT,
    postal_code TEXT,
    neighborhood TEXT,
    address TEXT,
    street_type TEXT,
    street_name TEXT,
    exterior_number TEXT,
    interior_number TEXT,
    locality TEXT,
    latitude NUMERIC,
    longitude NUMERIC,
    type TEXT NOT NULL,
    category TEXT NOT NULL,
    is_commercial BOOLEAN DEFAULT false,
    capacity INTEGER DEFAULT NULL,
    rental_period TEXT DEFAULT 'mensual',
    main_image_url TEXT,
    features TEXT[] DEFAULT '{}',
    bedrooms INTEGER DEFAULT 0 CHECK (bedrooms >= 0),
    bathrooms NUMERIC DEFAULT 0 CHECK (bathrooms >= 0),
    area NUMERIC DEFAULT 0 CHECK (area >= 0),
    floors INTEGER DEFAULT 0 CHECK (floors >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_products_category_type ON public.products(category, type);
CREATE INDEX IF NOT EXISTS idx_products_city ON public.products(city);
CREATE INDEX IF NOT EXISTS idx_products_created_at ON public.products(created_at DESC);

-- 3. TABLA PRODUCT_MEDIA
CREATE TABLE IF NOT EXISTS public.product_media (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    media_url TEXT NOT NULL,
    storage_path TEXT,
    media_type TEXT NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video')),
    display_order INTEGER NOT NULL DEFAULT 0,
    is_primary BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_product_media_product_id ON public.product_media(product_id, display_order);

-- 4. TABLA CONTACT_MESSAGES
CREATE TABLE IF NOT EXISTS public.contact_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 100),
    whatsapp TEXT NOT NULL CHECK (char_length(whatsapp) BETWEEN 7 AND 30),
    email TEXT NOT NULL CHECK (char_length(email) BETWEEN 5 AND 100),
    city TEXT NOT NULL CHECK (char_length(city) <= 100),
    message TEXT CHECK (char_length(COALESCE(message, '')) <= 2000),
    read BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_created_at ON public.contact_messages(created_at DESC);

-- 5. TABLA SITE_CONTENT
CREATE TABLE IF NOT EXISTS public.site_content (
    id TEXT PRIMARY KEY,
    section TEXT NOT NULL,
    key TEXT NOT NULL,
    value JSONB NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. TABLA LEGAL_ARTICLES
CREATE TABLE IF NOT EXISTS public.legal_articles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('ley', 'imss', 'infonavit', 'notarial', 'general')),
    summary TEXT NOT NULL,
    content TEXT NOT NULL,
    important_notice TEXT DEFAULT NULL,
    published BOOLEAN DEFAULT true,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 7. HABILITAR RLS EN TODAS LAS TABLAS
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.legal_articles ENABLE ROW LEVEL SECURITY;

-- 8. POLÍTICAS RLS: USER_PROFILES
DROP POLICY IF EXISTS "Permitir a usuarios leer su propio perfil" ON public.user_profiles;
DROP POLICY IF EXISTS "Permitir a administradores leer todos los perfiles" ON public.user_profiles;
DROP POLICY IF EXISTS "Permitir a usuarios actualizar su propio perfil" ON public.user_profiles;
DROP POLICY IF EXISTS "Admins can manage profiles" ON public.user_profiles;

CREATE POLICY "Permitir a usuarios leer su propio perfil"
    ON public.user_profiles FOR SELECT TO authenticated
    USING (auth.uid() = id);

CREATE POLICY "Permitir a administradores leer todos los perfiles"
    ON public.user_profiles FOR SELECT TO authenticated
    USING (public.is_admin());

CREATE POLICY "Permitir a usuarios actualizar su propio perfil"
    ON public.user_profiles FOR UPDATE TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (
      auth.uid() = id
      AND role = (SELECT up.role FROM public.user_profiles up WHERE up.id = auth.uid())
    );

CREATE POLICY "Admins can manage profiles"
    ON public.user_profiles FOR ALL TO authenticated
    USING (public.is_admin());

-- 9. POLÍTICAS RLS: CONTACT_MESSAGES
DROP POLICY IF EXISTS "Anyone can insert contact message" ON public.contact_messages;
DROP POLICY IF EXISTS "Only admins and agents can read messages" ON public.contact_messages;
DROP POLICY IF EXISTS "Only admins and agents can update messages" ON public.contact_messages;
DROP POLICY IF EXISTS "Only admins can delete messages" ON public.contact_messages;

CREATE POLICY "Anyone can insert contact message"
    ON public.contact_messages FOR INSERT TO anon, authenticated
    WITH CHECK (true);

CREATE POLICY "Only admins and agents can read messages"
    ON public.contact_messages FOR SELECT TO authenticated
    USING (public.is_admin_or_agent());

CREATE POLICY "Only admins and agents can update messages"
    ON public.contact_messages FOR UPDATE TO authenticated
    USING (public.is_admin_or_agent());

CREATE POLICY "Only admins can delete messages"
    ON public.contact_messages FOR DELETE TO authenticated
    USING (public.is_admin());

-- 10. POLÍTICAS RLS: PRODUCTS, PRODUCT_MEDIA, SITE_CONTENT, LEGAL_ARTICLES
DROP POLICY IF EXISTS "Public read products" ON public.products;
DROP POLICY IF EXISTS "Admins and agents can insert products" ON public.products;
DROP POLICY IF EXISTS "Admins and agents can update products" ON public.products;
DROP POLICY IF EXISTS "Only admins can delete products" ON public.products;

CREATE POLICY "Public read products"
    ON public.products FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins and agents can insert products"
    ON public.products FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_agent());
CREATE POLICY "Admins and agents can update products"
    ON public.products FOR UPDATE TO authenticated USING (public.is_admin_or_agent());
CREATE POLICY "Only admins can delete products"
    ON public.products FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Public read product media" ON public.product_media;
DROP POLICY IF EXISTS "Admins and agents can manage media" ON public.product_media;

CREATE POLICY "Public read product media"
    ON public.product_media FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins and agents can manage media"
    ON public.product_media FOR ALL TO authenticated USING (public.is_admin_or_agent());

DROP POLICY IF EXISTS "Public read site content" ON public.site_content;
DROP POLICY IF EXISTS "Admins can manage site content" ON public.site_content;

CREATE POLICY "Public read site content"
    ON public.site_content FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins can manage site content"
    ON public.site_content FOR ALL TO authenticated USING (public.is_admin_or_agent());

DROP POLICY IF EXISTS "Public read legal articles" ON public.legal_articles;
DROP POLICY IF EXISTS "Admins can manage legal articles" ON public.legal_articles;

CREATE POLICY "Public read legal articles"
    ON public.legal_articles FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins can manage legal articles"
    ON public.legal_articles FOR ALL TO authenticated USING (public.is_admin_or_agent());

-- 11. BLINDAJE DE SUPABASE STORAGE
UPDATE storage.buckets
SET
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
WHERE id = 'product-images';

ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir lectura publica de product-images" ON storage.objects;
DROP POLICY IF EXISTS "Restringir subida a admin y agentes" ON storage.objects;
DROP POLICY IF EXISTS "Restringir modificacion y borrado a admin" ON storage.objects;
DROP POLICY IF EXISTS "Restringir eliminacion a admin" ON storage.objects;

CREATE POLICY "Permitir lectura publica de product-images"
    ON storage.objects FOR SELECT USING (bucket_id = 'product-images');

CREATE POLICY "Restringir subida a admin y agentes"
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'product-images' AND (public.is_admin_or_agent() OR auth.role() = 'service_role'));

CREATE POLICY "Restringir modificacion y borrado a admin"
    ON storage.objects FOR UPDATE TO authenticated
    USING (bucket_id = 'product-images' AND (public.is_admin() OR auth.role() = 'service_role'));

CREATE POLICY "Restringir eliminacion a admin"
    ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id = 'product-images' AND (public.is_admin() OR auth.role() = 'service_role'));
