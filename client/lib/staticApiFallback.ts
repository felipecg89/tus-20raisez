import { supabase } from "./supabase";
import { ContentBlock, LegalArticle, Product } from "@shared/api";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function mapProductRow(row: any): Product {
  return {
    id: String(row.id),
    name: row.name || "",
    description: row.description || "",
    price: Number(row.price || 0),
    city: row.city || "",
    state: row.state || undefined,
    postalCode: row.postal_code || undefined,
    neighborhood: row.neighborhood || undefined,
    address: row.address || undefined,
    streetType: row.street_type || undefined,
    streetName: row.street_name || undefined,
    exteriorNumber: row.exterior_number || undefined,
    interiorNumber: row.interior_number || undefined,
    locality: row.locality || undefined,
    latitude: row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : undefined,
    longitude:
      row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : undefined,
    type: row.type || "casa",
    category: row.category || "compra",
    isCommercial: Boolean(row.is_commercial),
    capacity: row.capacity !== null && row.capacity !== undefined ? Number(row.capacity) : undefined,
    rentalPeriod: row.rental_period || undefined,
    image: row.main_image_url || row.image || "",
    features: Array.isArray(row.features) ? row.features : [],
    bedrooms: row.bedrooms || 0,
    bathrooms: row.bathrooms || 0,
    area: row.area || 0,
    floors: row.floors || 0,
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString(),
  };
}

function isSafeAssetUrl(url: unknown): boolean {
  if (!url) return true;
  if (typeof url !== "string") return false;
  return url.startsWith("/images/") || /^https:\/\/[a-zA-Z0-9.-]+(:\d+)?\//.test(url);
}

const ALLOWED_PRODUCT_TYPES = new Set([
  "casa",
  "departamento",
  "terreno",
  "comercio",
  "salon_fiestas",
]);
const ALLOWED_PRODUCT_CATEGORIES = new Set(["compra", "renta"]);
const ALLOWED_RENTAL_PERIODS = new Set(["evento", "dia", "mensual", "anual"]);

function mapProductPayloadToRow(body: any, isUpdate = false) {
  const name = String(body.name || "").trim().slice(0, 160);
  const description = String(body.description || "").trim().slice(0, 5000);
  const city = String(body.city || "").trim().slice(0, 100);
  const numericPrice = Number(body.price);

  if (name.length < 3) {
    throw new Error("El nombre debe tener al menos 3 caracteres");
  }
  if (description.length < 5) {
    throw new Error("La descripción debe tener al menos 5 caracteres");
  }
  if (city.length < 2) {
    throw new Error("La ciudad debe tener al menos 2 caracteres");
  }
  if (!Number.isFinite(numericPrice) || numericPrice <= 0 || numericPrice > 100_000_000) {
    throw new Error("El precio debe ser mayor a 0 y menor a 100,000,000");
  }
  if (!ALLOWED_PRODUCT_TYPES.has(String(body.type || ""))) {
    throw new Error("Tipo de inmueble no permitido");
  }
  if (!ALLOWED_PRODUCT_CATEGORIES.has(String(body.category || ""))) {
    throw new Error("Categoría no permitida");
  }
  if (!isSafeAssetUrl(body.image)) {
    throw new Error("La URL de imagen debe comenzar con https:// o /images/");
  }

  const lat = body.latitude !== undefined && body.latitude !== null && body.latitude !== "" ? Number(body.latitude) : null;
  const lng = body.longitude !== undefined && body.longitude !== null && body.longitude !== "" ? Number(body.longitude) : null;
  if (lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) {
    throw new Error("La latitud debe estar entre -90 y 90");
  }
  if (lng !== null && (!Number.isFinite(lng) || lng < -180 || lng > 180)) {
    throw new Error("La longitud debe estar entre -180 y 180");
  }

  const safeRentalPeriod =
    body.rentalPeriod && ALLOWED_RENTAL_PERIODS.has(String(body.rentalPeriod))
      ? String(body.rentalPeriod)
      : body.category === "renta"
        ? "mensual"
        : null;

  const clampNum = (v: unknown, max: number, integer = false) => {
    const n = Number(v || 0);
    if (!Number.isFinite(n) || n < 0) return 0;
    const bounded = Math.min(n, max);
    return integer ? Math.floor(bounded) : bounded;
  };

  const row: Record<string, any> = {
    name,
    description,
    price: numericPrice,
    city,
    state: body.state ? String(body.state).trim().slice(0, 100) : null,
    postal_code: body.postalCode ? String(body.postalCode).trim().slice(0, 15) : null,
    neighborhood: body.neighborhood ? String(body.neighborhood).trim().slice(0, 120) : null,
    address: body.address ? String(body.address).trim().slice(0, 240) : null,
    street_type: body.streetType ? String(body.streetType).trim().slice(0, 50) : null,
    street_name: body.streetName ? String(body.streetName).trim().slice(0, 140) : null,
    exterior_number: body.exteriorNumber ? String(body.exteriorNumber).trim().slice(0, 30) : null,
    interior_number: body.interiorNumber ? String(body.interiorNumber).trim().slice(0, 30) : null,
    locality: body.locality ? String(body.locality).trim().slice(0, 120) : null,
    latitude: lat,
    longitude: lng,
    type: body.type,
    category: body.category,
    is_commercial: Boolean(body.isCommercial),
    capacity:
      body.capacity !== undefined && body.capacity !== null && body.capacity !== ""
        ? clampNum(body.capacity, 100_000, true)
        : null,
    rental_period: safeRentalPeriod,
    main_image_url: body.image || null,
    features: Array.isArray(body.features)
      ? body.features.slice(0, 50).map((f: unknown) => String(f || "").trim().slice(0, 160)).filter(Boolean)
      : [],
    bedrooms: clampNum(body.bedrooms, 100, true),
    bathrooms: clampNum(body.bathrooms, 100, false),
    area: clampNum(body.area, 10_000_000, false),
    floors: clampNum(body.floors, 200, true),
  };
  if (isUpdate) {
    row.updated_at = new Date().toISOString();
  }
  return row;
}

function detectBinarySignature(bytes: Uint8Array): { mime: string; ext: string } | null {
  if (bytes.length < 12) return null;

  // JPEG (FF D8 FF)
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  // PNG firma completa de 8 bytes (89 50 4E 47 0D 0A 1A 0A)
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }
  // WEBP (RIFF....WEBP)
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mime: "image/webp", ext: "webp" };
  }

  return null;
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; mime: string; ext: string } | null {
  const match = dataUrl.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
  if (!match) return null;

  let binary = "";
  try {
    binary = atob(match[2]);
  } catch {
    return null;
  }

  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  const detected = detectBinarySignature(bytes);
  if (!detected) return null;

  return {
    blob: new Blob([bytes], { type: detected.mime }),
    mime: detected.mime,
    ext: detected.ext,
  };
}

const DEFAULT_CONTENT_BLOCKS: ContentBlock[] = [
  {
    id: "hero-title",
    section: "hero",
    key: "title",
    value: "Invierte. Protege. Regresa. Tu patrimonio en México seguro desde EE. UU.",
    updatedAt: new Date().toISOString(),
  },
  {
    id: "hero-subtitle",
    section: "hero",
    key: "subtitle",
    value:
      "Venta y renta de casas, comercios, salones de fiestas, trámites de IMSS y asesoría legal con fe notarial.",
    updatedAt: new Date().toISOString(),
  },
];

const DEFAULT_LEGAL_ARTICLES: LegalArticle[] = [
  {
    id: "1",
    title: "Reforma a Leyes Notariales y Poderes Consulares para Paisanos",
    category: "notarial",
    summary: "Cómo otorgar poderes notariales válidos en México desde los consulados en EE. UU. sin viajar.",
    content:
      "Los ciudadanos mexicanos que residen en EE. UU. pueden otorgar poderes notariales de pleitos y cobranzas o de dominio ante su consulado mexicano más cercano. Este poder tiene plena validez jurídica ante cualquier notario en la República Mexicana.",
    importantNotice:
      "Asegúrate de llevar tu pasaporte mexicano vigente o matrícula consular y copia de las escrituras del inmueble.",
    published: true,
    order: 1,
    updatedAt: new Date().toISOString(),
  },
  {
    id: "2",
    title: "Modalidad 40 del IMSS: Reactiva y Maximiza tu Pensión desde el Extranjero",
    category: "imss",
    summary: "Reglas vigentes para registrarte y aportar semanas cotizadas viviendo en Estados Unidos.",
    content:
      "Si cotizaste al IMSS antes del 1 de julio de 1997 (Ley 73), puedes inscribirte en la Continuación Voluntaria al Régimen Obligatorio (Modalidad 40) para mejorar tu salario base de cotización y obtener una pensión de hasta 25 UMAS mensuales.",
    importantNotice: "No dejes pasar más de 5 años desde tu última baja laboral en México sin reactivarte.",
    published: true,
    order: 2,
    updatedAt: new Date().toISOString(),
  },
];

function parseBody(init?: RequestInit): any {
  if (!init?.body || typeof init.body !== "string") return {};
  try {
    return JSON.parse(init.body);
  } catch {
    return {};
  }
}

/**
 * Resuelve llamadas /api/* directamente contra Supabase cuando la app
 * corre en un hosting estático sin servidor Node/Express.
 */
export async function handleStaticSupabaseApi(
  rawUrl: string,
  init: RequestInit = {}
): Promise<Response | null> {
  const parsedUrl = new URL(rawUrl, window.location.origin);
  const path = parsedUrl.pathname.replace(/\/+$/, "");
  const method = (init.method || "GET").toUpperCase();
  const body = parseBody(init);

  // 1. Subida y borrado de imágenes en Supabase Storage (solo JPG, PNG, WEBP máx. 5 MB)
  if (path === "/api/upload/image") {
    if (method === "POST") {
      const parsed = dataUrlToBlob(body.imageData || "");
      if (!parsed) {
        return jsonResponse(
          { error: "Formato no permitido. Usa imágenes verificadas JPG, PNG o WEBP." },
          400
        );
      }

      const maxBytes = 5 * 1024 * 1024;
      if (parsed.blob.size > maxBytes) {
        return jsonResponse({ error: "La imagen excede el límite permitido (5 MB)." }, 400);
      }

      const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      const storagePath = `products/${uniqueSuffix}.${parsed.ext}`;

      const { error } = await supabase.storage
        .from("product-images")
        .upload(storagePath, parsed.blob, {
          contentType: parsed.mime,
          cacheControl: "31536000",
          upsert: false,
        });

      if (error) {
        return jsonResponse({ error: error.message || "Error al subir el archivo a Storage" }, 400);
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from("product-images").getPublicUrl(storagePath);

      return jsonResponse({ url: publicUrl, path: storagePath, success: true });
    }

    if (method === "DELETE") {
      const storagePath = String(body.path || "");
      if (!/^products\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(storagePath)) {
        return jsonResponse({ error: "Ruta de archivo no permitida" }, 400);
      }
      const { error } = await supabase.storage.from("product-images").remove([storagePath]);
      if (error) {
        return jsonResponse({ error: error.message }, 400);
      }
      return jsonResponse({ success: true });
    }
  }

  // 2. Medios adicionales de productos (/api/products/:productId/media y /api/products/media...)
  const productMediaMatch = path.match(/^\/api\/products\/([^/]+)\/media$/);
  if (productMediaMatch && method === "GET") {
    const productId = productMediaMatch[1];
    const page = Math.max(1, parseInt(parsedUrl.searchParams.get("page") || "1", 10));
    const limit = Math.min(100, parseInt(parsedUrl.searchParams.get("limit") || "50", 10));
    const offset = (page - 1) * limit;

    const { data, error, count } = await supabase
      .from("product_media")
      .select("*", { count: "exact" })
      .eq("product_id", productId)
      .order("display_order", { ascending: true })
      .range(offset, offset + limit - 1);

    if (error) return jsonResponse({ error: error.message }, 400);

    const total = count || 0;
    const totalPages = Math.ceil(total / limit);
    return jsonResponse({
      data: data || [],
      pagination: { page, limit, total, totalPages, hasNext: page < totalPages, hasPrev: page > 1 },
    });
  }

  if (path === "/api/products/media" && method === "POST") {
    const { productId, mediaType, mediaUrl, storagePath } = body;
    if (!mediaUrl || !isSafeAssetUrl(mediaUrl)) {
      return jsonResponse({ error: "URL de imagen no permitida" }, 400);
    }
    if (mediaType && mediaType !== "image") {
      return jsonResponse({ error: "Solo se permiten imágenes verificadas" }, 400);
    }
    const { data: existing } = await supabase
      .from("product_media")
      .select("display_order")
      .eq("product_id", productId)
      .order("display_order", { ascending: false })
      .limit(1);

    const displayOrder = (existing?.[0]?.display_order ?? -1) + 1;
    const { data, error } = await supabase
      .from("product_media")
      .insert([
        {
          product_id: productId,
          media_type: mediaType,
          media_url: mediaUrl,
          storage_path: storagePath,
          display_order: displayOrder,
        },
      ])
      .select()
      .single();

    if (error) return jsonResponse({ error: error.message }, 400);
    return jsonResponse(data, 201);
  }

  if (path === "/api/products/media/bulk" && method === "POST") {
    const { productId, mediaItems } = body;
    if (!productId || !Array.isArray(mediaItems) || mediaItems.length === 0) {
      return jsonResponse({ error: "Campos requeridos faltantes" }, 400);
    }
    if (mediaItems.length > 50) {
      return jsonResponse({ error: "Máximo 50 fotografías por operación masiva" }, 400);
    }
    for (const item of mediaItems) {
      if (!item?.mediaUrl || !isSafeAssetUrl(item.mediaUrl)) {
        return jsonResponse({ error: "Una o más URLs de imagen no están permitidas" }, 400);
      }
      if (item.mediaType && item.mediaType !== "image") {
        return jsonResponse({ error: "Solo se permiten imágenes verificadas" }, 400);
      }
    }
    const { data: existing } = await supabase
      .from("product_media")
      .select("display_order")
      .eq("product_id", productId)
      .order("display_order", { ascending: false })
      .limit(1);

    const startOrder = (existing?.[0]?.display_order ?? -1) + 1;
    const rows = mediaItems.map((item: any, idx: number) => ({
      product_id: productId,
      media_type: "image",
      media_url: item.mediaUrl,
      storage_path: item.storagePath || null,
      display_order: startOrder + idx,
    }));

    const { data, error } = await supabase.from("product_media").insert(rows).select();
    if (error) return jsonResponse({ error: error.message }, 400);
    return jsonResponse({ message: `${data.length} archivos agregados`, data }, 201);
  }

  if (path === "/api/products/media/reorder" && method === "PUT") {
    const { mediaId, newOrder } = body;
    const { data, error } = await supabase
      .from("product_media")
      .update({ display_order: newOrder })
      .eq("id", mediaId)
      .select()
      .single();

    if (error) return jsonResponse({ error: error.message }, 400);
    return jsonResponse(data);
  }

  const deleteMediaMatch = path.match(/^\/api\/products\/media\/([^/]+)$/);
  if (deleteMediaMatch && method === "DELETE") {
    const mediaId = deleteMediaMatch[1];
    const { data, error } = await supabase
      .from("product_media")
      .delete()
      .eq("id", mediaId)
      .select()
      .single();

    if (error) return jsonResponse({ error: error.message }, 400);
    return jsonResponse(data);
  }

  // 3. Productos (/api/products y /api/products/:id)
  if (path === "/api/products") {
    if (method === "GET") {
      const page = Math.max(1, parseInt(parsedUrl.searchParams.get("page") || "1", 10));
      const limit = Math.min(100, parseInt(parsedUrl.searchParams.get("limit") || "20", 10));
      const search = (parsedUrl.searchParams.get("search") || "").trim();
      const category = (parsedUrl.searchParams.get("category") || "").trim();
      const type = (parsedUrl.searchParams.get("type") || "").trim();
      const offset = (page - 1) * limit;

      let query = supabase
        .from("products")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false });

      if (category && category !== "all") {
        query = query.eq("category", category);
      }
      if (type && type !== "all") {
        query = query.eq("type", type);
      }
      if (search) {
        const cleanSearch = search.replace(/[%_,]/g, "");
        if (cleanSearch) {
          query = query.or(
            `name.ilike.%${cleanSearch}%,city.ilike.%${cleanSearch}%,description.ilike.%${cleanSearch}%`
          );
        }
      }

      const { data, error, count } = await query.range(offset, offset + limit - 1);
      if (error) return jsonResponse({ error: error.message }, 400);

      const total = count || 0;
      const totalPages = Math.max(1, Math.ceil(total / limit));

      return jsonResponse({
        data: (data || []).map(mapProductRow),
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
      });
    }

    if (method === "POST") {
      try {
        const row = mapProductPayloadToRow(body, false);
        const { data, error } = await supabase
          .from("products")
          .insert([row])
          .select()
          .single();

        if (error) return jsonResponse({ error: error.message }, 400);
        return jsonResponse(mapProductRow(data), 201);
      } catch (err: any) {
        return jsonResponse({ error: err?.message || "Datos de propiedad inválidos" }, 400);
      }
    }
  }

  const singleProductMatch = path.match(/^\/api\/products\/([^/]+)$/);
  if (singleProductMatch && singleProductMatch[1] !== "media") {
    const productId = singleProductMatch[1];

    if (method === "GET") {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("id", productId)
        .single();

      if (error || !data) return jsonResponse({ error: "Producto no encontrado" }, 404);
      return jsonResponse(mapProductRow(data));
    }

    if (method === "PUT") {
      try {
        const row = mapProductPayloadToRow(body, true);
        const { data, error } = await supabase
          .from("products")
          .update(row)
          .eq("id", productId)
          .select()
          .single();

        if (error) return jsonResponse({ error: error.message }, 400);
        return jsonResponse(mapProductRow(data));
      } catch (err: any) {
        return jsonResponse({ error: err?.message || "Datos de propiedad inválidos" }, 400);
      }
    }

    if (method === "DELETE") {
      const { data, error } = await supabase
        .from("products")
        .delete()
        .eq("id", productId)
        .select()
        .single();

      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse(mapProductRow(data));
    }
  }

  // 4. Estadísticas y Mensajes (/api/stats y /api/messages...)
  if (path === "/api/stats" && method === "GET") {
    const { data, error } = await supabase.from("contact_messages").select("read");
    if (error) {
      return jsonResponse({ totalMessages: 0, unreadMessages: 0 });
    }
    const rows = data || [];
    return jsonResponse({
      totalMessages: rows.length,
      unreadMessages: rows.filter((m: any) => !m.read).length,
    });
  }

  if (path === "/api/messages" || path === "/api/contact") {
    if (method === "GET") {
      const { data, error } = await supabase
        .from("contact_messages")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) return jsonResponse([], 200);
      return jsonResponse(
        (data || []).map((m: any) => ({
          id: m.id,
          name: m.name,
          whatsapp: m.whatsapp,
          email: m.email,
          city: m.city || "",
          message: m.message || "",
          createdAt: m.created_at,
          read: Boolean(m.read),
        }))
      );
    }

    if (method === "POST") {
      if (body._honeypot) {
        return jsonResponse({ id: "ok", message: "Mensaje recibido", emailSent: true }, 201);
      }
      const { name, whatsapp, email, city, message } = body;
      const cleanName = String(name || "").trim().slice(0, 100);
      const cleanWhatsapp = String(whatsapp || "").trim().slice(0, 30);
      const cleanEmail = String(email || "").trim().toLowerCase().slice(0, 100);
      const cleanCity = String(city || "").trim().slice(0, 100);
      if (cleanName.length < 2 || cleanWhatsapp.length < 7 || cleanCity.length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
        return jsonResponse({ error: "Verifica que nombre, WhatsApp, correo y ciudad sean válidos" }, 400);
      }

      const cleanPayload = {
        name: cleanName,
        whatsapp: cleanWhatsapp,
        email: cleanEmail,
        city: cleanCity,
        message: typeof message === "string" ? message.trim().slice(0, 2000) : "",
      };

      const { error } = await supabase.from("contact_messages").insert([
        {
          ...cleanPayload,
          read: false,
        },
      ]);

      // Disparar envío SMTP en Hostinger Web Hosting si el endpoint PHP está disponible
      let phpEmailOk = false;
      try {
        const phpRes = await window.fetch("/api/contact.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(cleanPayload),
        });
        const ct = phpRes.headers.get("content-type") || "";
        if (phpRes.ok && ct.includes("application/json")) {
          phpEmailOk = true;
        }
      } catch {
        // Ignorar si no hay runtime PHP
      }

      if (error && !phpEmailOk) return jsonResponse({ error: error.message }, 400);
      return jsonResponse(
        { id: "ok", message: "Mensaje enviado correctamente", emailSent: phpEmailOk },
        201
      );
    }
  }

  const readMessageMatch = path.match(/^\/api\/messages\/([^/]+)\/read$/);
  if (readMessageMatch && method === "PUT") {
    const id = readMessageMatch[1];
    const { data, error } = await supabase
      .from("contact_messages")
      .update({ read: true })
      .eq("id", id)
      .select()
      .single();

    if (error) return jsonResponse({ error: error.message }, 400);
    return jsonResponse({
      id: data.id,
      name: data.name,
      whatsapp: data.whatsapp,
      email: data.email,
      city: data.city,
      message: data.message,
      createdAt: data.created_at,
      read: Boolean(data.read),
    });
  }

  const singleMessageMatch = path.match(/^\/api\/messages\/([^/]+)$/);
  if (singleMessageMatch) {
    const id = singleMessageMatch[1];
    if (method === "DELETE") {
      const { error } = await supabase.from("contact_messages").delete().eq("id", id);
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse({ success: true, id });
    }
  }

  // 5. Bloques de contenido (/api/content...)
  if (path === "/api/content") {
    if (method === "GET") {
      const section = parsedUrl.searchParams.get("section");
      let query = supabase.from("site_content").select("*");
      if (section) query = query.eq("section", section);
      const { data, error } = await query;
      if (!error && Array.isArray(data) && data.length > 0) {
        return jsonResponse(
          data.map((d: any) => ({
            id: d.id,
            section: d.section,
            key: d.key,
            value: d.value,
            updatedAt: d.updated_at,
          }))
        );
      }
      return jsonResponse(
        section
          ? DEFAULT_CONTENT_BLOCKS.filter((c) => c.section === section)
          : DEFAULT_CONTENT_BLOCKS
      );
    }

    if (method === "POST") {
      const section = String(body.section || "").trim().slice(0, 64);
      const key = String(body.key || "").trim().slice(0, 64);
      const value = body.value;
      if (!section || !key || value === undefined || value === null) {
        return jsonResponse({ error: "Sección, clave y valor son requeridos" }, 400);
      }
      if (JSON.stringify(value).length > 20_000) {
        return jsonResponse({ error: "El contenido excede el límite permitido" }, 400);
      }
      const id = `${section}-${key}`;
      const { data, error } = await supabase
        .from("site_content")
        .upsert({ id, section, key, value, updated_at: new Date().toISOString() })
        .select()
        .single();
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse(
        { id: data.id, section: data.section, key: data.key, value: data.value, updatedAt: data.updated_at },
        201
      );
    }
  }

  const singleContentMatch = path.match(/^\/api\/content\/([^/]+)$/);
  if (singleContentMatch) {
    const id = singleContentMatch[1].slice(0, 128);
    if (method === "PUT") {
      const value = body.value;
      if (value === undefined || value === null || JSON.stringify(value).length > 20_000) {
        return jsonResponse({ error: "Contenido inválido o excede el límite permitido" }, 400);
      }
      const hasSectionAndKey = Boolean(body.section && body.key);
      const query = hasSectionAndKey
        ? supabase
            .from("site_content")
            .upsert({
              id,
              section: String(body.section).trim().slice(0, 64),
              key: String(body.key).trim().slice(0, 64),
              value,
              updated_at: new Date().toISOString(),
            })
            .select()
            .single()
        : supabase
            .from("site_content")
            .update({
              value,
              updated_at: new Date().toISOString(),
            })
            .eq("id", id)
            .select()
            .single();
      const { data, error } = await query;
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse({
        id: data.id,
        section: data.section,
        key: data.key,
        value: data.value,
        updatedAt: data.updated_at,
      });
    }
    if (method === "DELETE") {
      const { error } = await supabase.from("site_content").delete().eq("id", id);
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse({ success: true, id });
    }
  }

  // 6. Artículos legales (/api/legal-articles...)
  if (path === "/api/legal-articles") {
    if (method === "GET") {
      const category = parsedUrl.searchParams.get("category");
      const onlyPublished = parsedUrl.searchParams.get("onlyPublished");
      const { data: sessionData } = await supabase.auth.getSession();
      const enforcePublished = onlyPublished === "true" || !sessionData.session;
      let query = supabase
        .from("legal_articles")
        .select("*")
        .order("display_order", { ascending: true });
      if (category && category !== "all") query = query.eq("category", category);
      if (enforcePublished) query = query.eq("published", true);
      const { data, error } = await query;
      if (!error && Array.isArray(data) && (data.length > 0 || !enforcePublished)) {
        return jsonResponse(
          data.map((item: any) => ({
            id: item.id,
            title: item.title,
            category: item.category,
            summary: item.summary,
            content: item.content,
            importantNotice: item.important_notice,
            published: item.published,
            order: item.display_order || 0,
            updatedAt: item.updated_at,
          }))
        );
      }
      if (error && !enforcePublished) {
        return jsonResponse({ error: error.message }, 400);
      }
      const fallbackArticles = DEFAULT_LEGAL_ARTICLES.filter((a) => a.published);
      return jsonResponse(
        category && category !== "all"
          ? fallbackArticles.filter((a) => a.category === category)
          : fallbackArticles
      );
    }

    if (method === "POST") {
      const validCategories = new Set(["ley", "imss", "infonavit", "notarial", "general"]);
      const title = String(body.title || "").trim().slice(0, 200);
      const category = String(body.category || "").trim();
      const summary = String(body.summary || "").trim().slice(0, 1000);
      const content = String(body.content || "").trim().slice(0, 25_000);
      const importantNotice = body.importantNotice
        ? String(body.importantNotice).trim().slice(0, 1000)
        : null;
      if (!title || !content || !validCategories.has(category)) {
        return jsonResponse({ error: "Título, categoría válida y contenido son requeridos" }, 400);
      }
      const { published, order } = body;
      const { data, error } = await supabase
        .from("legal_articles")
        .insert([
          {
            title,
            category,
            summary,
            content,
            important_notice: importantNotice,
            published: published !== undefined ? Boolean(published) : true,
            display_order: order ? Math.max(0, Number(order)) : 0,
          },
        ])
        .select()
        .single();
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse(
        {
          id: data.id,
          title: data.title,
          category: data.category,
          summary: data.summary,
          content: data.content,
          importantNotice: data.important_notice,
          published: data.published,
          order: data.display_order,
          updatedAt: data.updated_at,
        },
        201
      );
    }
  }

  const singleLegalMatch = path.match(/^\/api\/legal-articles\/([^/]+)$/);
  if (singleLegalMatch) {
    const id = singleLegalMatch[1];
    if (method === "PUT") {
      const validCategories = new Set(["ley", "imss", "infonavit", "notarial", "general"]);
      const updatePayload: Record<string, any> = {
        updated_at: new Date().toISOString(),
      };
      if (body.title !== undefined) updatePayload.title = String(body.title).trim().slice(0, 200);
      if (body.category !== undefined) {
        if (!validCategories.has(String(body.category))) {
          return jsonResponse({ error: "Categoría inválida" }, 400);
        }
        updatePayload.category = String(body.category);
      }
      if (body.summary !== undefined) updatePayload.summary = String(body.summary).trim().slice(0, 1000);
      if (body.content !== undefined) updatePayload.content = String(body.content).trim().slice(0, 25_000);
      if (body.importantNotice !== undefined) {
        updatePayload.important_notice = body.importantNotice
          ? String(body.importantNotice).trim().slice(0, 1000)
          : null;
      }
      if (body.published !== undefined) updatePayload.published = Boolean(body.published);
      if (body.order !== undefined) updatePayload.display_order = Math.max(0, Number(body.order));

      const { data, error } = await supabase
        .from("legal_articles")
        .update(updatePayload)
        .eq("id", id)
        .select()
        .single();
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse({
        id: data.id,
        title: data.title,
        category: data.category,
        summary: data.summary,
        content: data.content,
        importantNotice: data.important_notice,
        published: data.published,
        order: data.display_order,
        updatedAt: data.updated_at,
      });
    }
    if (method === "DELETE") {
      const { error } = await supabase.from("legal_articles").delete().eq("id", id);
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse({ success: true, id });
    }
  }

  // 7. Gestión de perfiles de usuario (/api/users...)
  if (path === "/api/users") {
    if (method === "GET") {
      const { data, error } = await supabase
        .from("user_profiles")
        .select("id, email, role, created_at, updated_at")
        .order("created_at", { ascending: false });
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse(data || []);
    }
    if (method === "POST") {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) {
        return jsonResponse({ error: "Sesión expirada. Inicia sesión nuevamente." }, 401);
      }
      try {
        const phpRes = await fetch("/api/users.php", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify(body),
        });
        const ct = phpRes.headers.get("content-type") || "";
        if (ct.includes("application/json")) {
          return phpRes;
        }
      } catch {
        // Fallback si el hosting no soporta PHP
      }
      return jsonResponse(
        {
          error: "Servicio de gestión de usuarios temporalmente no disponible.",
        },
        503
      );
    }
  }

  const singleUserMatch = path.match(/^\/api\/users\/([^/]+)$/);
  if (singleUserMatch) {
    const id = singleUserMatch[1];
    if (method === "PUT") {
      const { data: authData } = await supabase.auth.getUser();
      if (authData?.user?.id === id && body.role !== "admin") {
        return jsonResponse(
          { error: "Por seguridad no puedes degradar tu propio rol de administrador." },
          400
        );
      }
      const { data, error } = await supabase
        .from("user_profiles")
        .update({ role: body.role, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select()
        .single();
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse(data);
    }
    if (method === "DELETE") {
      const { data: authData } = await supabase.auth.getUser();
      if (authData?.user?.id === id) {
        return jsonResponse(
          { error: "Por seguridad no puedes eliminar tu propia cuenta activa." },
          400
        );
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (accessToken) {
        try {
          const phpRes = await fetch("/api/users.php", {
            method: "DELETE",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({ id }),
          });
          const ct = phpRes.headers.get("content-type") || "";
          if (ct.includes("application/json")) {
            return phpRes;
          }
        } catch {
          // Continuar al fallback de perfil si PHP no está disponible
        }
      }

      const { error } = await supabase.from("user_profiles").delete().eq("id", id);
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse({
        message:
          "Perfil revocado del panel. Para eliminar por completo las credenciales, borra también la cuenta en Supabase Dashboard → Authentication → Users.",
      });
    }
  }

  return null;
}
