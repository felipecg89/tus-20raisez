import { RequestHandler } from "express";
import { z } from "zod";
import { Product } from "@shared/api";
import { supabase, supabaseAdmin } from "../lib/supabase";

export const FALLBACK_PRODUCTS: Product[] = [];

const uuidSchema = z.string().uuid("Identificador inválido");

const safeImageUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine(
    (val) =>
      val === "" ||
      val.startsWith("/images/") ||
      /^https:\/\/[a-zA-Z0-9.-]+(:\d+)?\//.test(val),
    "La URL de imagen debe comenzar con https:// o /images/"
  )
  .nullable()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null));

export const productPayloadSchema = z.object({
  name: z.string().trim().min(3, "Nombre demasiado corto").max(160),
  description: z.string().trim().min(5, "Descripción demasiado corta").max(5000),
  price: z.coerce
    .number()
    .positive("El precio debe ser mayor a 0")
    .max(100_000_000, "El precio excede el límite permitido"),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().max(100).nullable().optional(),
  postalCode: z.string().trim().max(15).nullable().optional(),
  neighborhood: z.string().trim().max(120).nullable().optional(),
  address: z.string().trim().max(240).nullable().optional(),
  streetType: z.string().trim().max(50).nullable().optional(),
  streetName: z.string().trim().max(140).nullable().optional(),
  exteriorNumber: z.string().trim().max(30).nullable().optional(),
  interiorNumber: z.string().trim().max(30).nullable().optional(),
  locality: z.string().trim().max(120).nullable().optional(),
  latitude: z.coerce.number().min(-90).max(90).nullable().optional(),
  longitude: z.coerce.number().min(-180).max(180).nullable().optional(),
  type: z.enum(["casa", "departamento", "terreno", "comercio", "salon_fiestas"]),
  category: z.enum(["compra", "renta"]),
  isCommercial: z.boolean().optional().default(false),
  capacity: z.coerce.number().int().min(0).max(100_000).nullable().optional(),
  rentalPeriod: z.enum(["evento", "dia", "mensual", "anual"]).nullable().optional(),
  image: safeImageUrlSchema,
  features: z.array(z.string().trim().max(160)).max(50).optional().default([]),
  bedrooms: z.coerce.number().int().min(0).max(100).optional().default(0),
  bathrooms: z.coerce.number().min(0).max(100).optional().default(0),
  area: z.coerce.number().min(0).max(10_000_000).optional().default(0),
  floors: z.coerce.number().int().min(0).max(200).optional().default(0),
}).strict();

function sanitizeLikePattern(raw: string): string {
  return raw
    .slice(0, 60)
    .replace(/[,.()%\\"_']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function mapRowToProduct(p: any): Product {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    price: Number(p.price),
    city: p.city,
    state: p.state,
    postalCode: p.postal_code,
    neighborhood: p.neighborhood,
    address: p.address,
    streetType: p.street_type,
    streetName: p.street_name,
    exteriorNumber: p.exterior_number,
    interiorNumber: p.interior_number,
    locality: p.locality,
    latitude: p.latitude !== null && p.latitude !== undefined ? Number(p.latitude) : undefined,
    longitude: p.longitude !== null && p.longitude !== undefined ? Number(p.longitude) : undefined,
    type: p.type,
    category: p.category || "compra",
    isCommercial: p.is_commercial || false,
    capacity: p.capacity ? Number(p.capacity) : undefined,
    rentalPeriod: p.rental_period || undefined,
    image: p.main_image_url,
    features: p.features || [],
    bedrooms: p.bedrooms || 0,
    bathrooms: p.bathrooms || 0,
    area: p.area || 0,
    floors: p.floors || 0,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  };
}

export const getProducts: RequestHandler = async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
  const offset = (page - 1) * limit;

  const city = typeof req.query.city === "string" ? sanitizeLikePattern(req.query.city) : "";
  const type = typeof req.query.type === "string" ? req.query.type.slice(0, 40) : "";
  const category = typeof req.query.category === "string" ? req.query.category.slice(0, 20) : "";
  const search = typeof req.query.search === "string" ? sanitizeLikePattern(req.query.search) : "";
  const minPriceRaw = req.query.minPrice ? Number(req.query.minPrice) : undefined;
  const maxPriceRaw = req.query.maxPrice ? Number(req.query.maxPrice) : undefined;
  const minPrice = minPriceRaw !== undefined && Number.isFinite(minPriceRaw) && minPriceRaw >= 0 ? minPriceRaw : undefined;
  const maxPrice = maxPriceRaw !== undefined && Number.isFinite(maxPriceRaw) && maxPriceRaw >= 0 ? maxPriceRaw : undefined;

  if (supabase) {
    try {
      let query = supabase.from("products").select("*", { count: "exact" });

      if (type && type !== "all") {
        query = query.eq("type", type);
      }
      if (category && category !== "all") {
        query = query.eq("category", category);
      }
      if (city && city !== "all") {
        query = query.ilike("city", `%${city}%`);
      }
      if (minPrice !== undefined) {
        query = query.gte("price", minPrice);
      }
      if (maxPrice !== undefined) {
        query = query.lte("price", maxPrice);
      }
      if (search.length > 0) {
        query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
      }

      const timeoutPromise = new Promise<{ error: Error }>((_, reject) =>
        setTimeout(() => reject(new Error("Supabase connection timeout")), 3000)
      );

      const queryPromise = query
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      const { data, error, count } = (await Promise.race([queryPromise, timeoutPromise])) as any;

      if (!error && Array.isArray(data)) {
        const products = data.map(mapRowToProduct);
        return res.json({
          data: products,
          pagination: {
            page,
            limit,
            total: count || products.length,
            totalPages: Math.ceil((count || products.length) / limit),
            hasNext: page < Math.ceil((count || products.length) / limit),
            hasPrev: page > 1,
          },
        });
      }
    } catch {
      // Fallback silencioso sin exponer error interno
    }
  }

  return res.json({
    data: [],
    pagination: {
      page,
      limit,
      total: 0,
      totalPages: 1,
      hasNext: false,
      hasPrev: false,
    },
  });
};

export const getProduct: RequestHandler = async (req, res) => {
  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ error: "Identificador de propiedad inválido" });
  }

  if (supabase) {
    try {
      const timeoutPromise = new Promise<{ error: Error }>((_, reject) =>
        setTimeout(() => reject(new Error("Supabase connection timeout")), 3000)
      );

      const queryPromise = supabase
        .from("products")
        .select("*")
        .eq("id", parsedId.data)
        .single();

      const { data, error } = (await Promise.race([queryPromise, timeoutPromise])) as any;

      if (!error && data) {
        return res.json(mapRowToProduct(data));
      }
    } catch {
      // Ignorar fallo de red
    }
  }

  return res.status(404).json({ error: "Producto no encontrado" });
};

export const createProduct: RequestHandler = async (req, res) => {
  try {
    const parsed = productPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || "Datos de propiedad inválidos",
      });
    }

    const v = parsed.data;
    const { data, error } = await supabaseAdmin
      .from("products")
      .insert([
        {
          name: v.name,
          description: v.description,
          price: v.price,
          city: v.city,
          state: v.state ?? null,
          postal_code: v.postalCode ?? null,
          neighborhood: v.neighborhood ?? null,
          address: v.address ?? null,
          street_type: v.streetType ?? null,
          street_name: v.streetName ?? null,
          exterior_number: v.exteriorNumber ?? null,
          interior_number: v.interiorNumber ?? null,
          locality: v.locality ?? null,
          latitude: v.latitude ?? null,
          longitude: v.longitude ?? null,
          type: v.type,
          category: v.category,
          is_commercial: v.isCommercial,
          capacity: v.capacity ?? null,
          rental_period: v.rentalPeriod || (v.category === "renta" ? "mensual" : null),
          main_image_url: v.image ?? null,
          features: v.features,
          bedrooms: v.bedrooms,
          bathrooms: v.bathrooms,
          area: v.area,
          floors: v.floors,
        },
      ])
      .select()
      .single();

    if (error || !data) {
      return res.status(400).json({ error: "No se pudo registrar la propiedad" });
    }

    return res.status(201).json(mapRowToProduct(data));
  } catch {
    return res.status(500).json({ error: "Error interno al crear producto" });
  }
};

export const updateProduct: RequestHandler = async (req, res) => {
  try {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      return res.status(400).json({ error: "Identificador de propiedad inválido" });
    }

    const parsed = productPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || "Datos de propiedad inválidos",
      });
    }

    const v = parsed.data;
    const { data, error } = await supabaseAdmin
      .from("products")
      .update({
        name: v.name,
        description: v.description,
        price: v.price,
        city: v.city,
        state: v.state ?? null,
        postal_code: v.postalCode ?? null,
        neighborhood: v.neighborhood ?? null,
        address: v.address ?? null,
        street_type: v.streetType ?? null,
        street_name: v.streetName ?? null,
        exterior_number: v.exteriorNumber ?? null,
        interior_number: v.interiorNumber ?? null,
        locality: v.locality ?? null,
        latitude: v.latitude ?? null,
        longitude: v.longitude ?? null,
        type: v.type,
        category: v.category,
        is_commercial: v.isCommercial,
        capacity: v.capacity ?? null,
        rental_period: v.rentalPeriod ?? null,
        main_image_url: v.image ?? null,
        features: v.features,
        bedrooms: v.bedrooms,
        bathrooms: v.bathrooms,
        area: v.area,
        floors: v.floors,
        updated_at: new Date().toISOString(),
      })
      .eq("id", parsedId.data)
      .select()
      .single();

    if (error) {
      return res.status(400).json({ error: "No se pudo actualizar la propiedad" });
    }

    if (!data) {
      return res.status(404).json({ error: "Producto no encontrado" });
    }

    return res.json(mapRowToProduct(data));
  } catch {
    return res.status(500).json({ error: "Error interno al actualizar producto" });
  }
};

export const deleteProduct: RequestHandler = async (req, res) => {
  try {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      return res.status(400).json({ error: "Identificador de propiedad inválido" });
    }

    const { data, error } = await supabaseAdmin
      .from("products")
      .delete()
      .eq("id", parsedId.data)
      .select()
      .single();

    if (error || !data) {
      return res.status(404).json({ error: "Producto no encontrado" });
    }

    return res.json(mapRowToProduct(data));
  } catch {
    return res.status(500).json({ error: "Error interno al eliminar producto" });
  }
};
