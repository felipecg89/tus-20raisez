import { RequestHandler } from "express";
import { z } from "zod";
import { supabaseAdmin } from "../lib/supabase";

const uuidSchema = z.string().uuid("Identificador inválido");

const allowedStorageOrigin = (() => {
  try {
    const raw = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
    return raw ? new URL(raw).origin : "";
  } catch {
    return "";
  }
})();

const safeMediaUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine((val) => {
    if (val.startsWith("/images/") && !val.includes("..")) return true;
    try {
      const u = new URL(val);
      return u.protocol === "https:" && (!allowedStorageOrigin || u.origin === allowedStorageOrigin);
    } catch {
      return false;
    }
  }, "La URL del medio debe pertenecer al almacenamiento oficial HTTPS");

const safeStoragePathSchema = z
  .string()
  .trim()
  .regex(/^products\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/, "Ruta de almacenamiento inválida");

const mediaItemSchema = z
  .object({
    mediaType: z.enum(["image", "video"]).default("image"),
    mediaUrl: safeMediaUrlSchema,
    storagePath: safeStoragePathSchema,
  })
  .strict();

const addMediaSchema = mediaItemSchema.extend({ productId: uuidSchema }).strict();

const bulkAddMediaSchema = z
  .object({
    productId: uuidSchema,
    mediaItems: z.array(mediaItemSchema).min(1).max(100),
  })
  .strict();

const reorderMediaSchema = z
  .object({
    mediaId: uuidSchema,
    newOrder: z.coerce.number().int().min(0).max(10_000),
  })
  .strict();

export const getProductMedia: RequestHandler = async (req, res) => {
  try {
    const parsedId = uuidSchema.safeParse(req.params.productId);
    if (!parsedId.success) {
      res.status(400).json({ error: "Identificador de propiedad inválido" });
      return;
    }
    const productId = parsedId.data;
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, parseInt(req.query.limit as string) || 50);
    const offset = (page - 1) * limit;

    const { data, error, count } = await supabaseAdmin
      .from("product_media")
      .select("*", { count: "exact" })
      .eq("product_id", productId)
      .order("display_order", { ascending: true })
      .range(offset, offset + limit - 1);

    if (error) throw error;

    res.json({
      data: data || [],
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit),
        hasNext: page < Math.ceil((count || 0) / limit),
        hasPrev: page > 1,
      },
    });
  } catch (error: any) {
    console.error("Error fetching product media:", error);
    res.status(500).json({ error: "Error al obtener medios del producto" });
  }
};

export const addProductMedia: RequestHandler = async (req, res) => {
  try {
    const parsed = addMediaSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || "Datos de medio inválidos",
      });
      return;
    }

    const { productId, mediaType, mediaUrl, storagePath } = parsed.data;

    const { data: existingMedia } = await supabaseAdmin
      .from("product_media")
      .select("display_order")
      .eq("product_id", productId)
      .order("display_order", { ascending: false })
      .limit(1);

    const displayOrder = (existingMedia?.[0]?.display_order ?? -1) + 1;

    const { data, error } = await supabaseAdmin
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

    if (error) throw error;

    res.status(201).json(data);
  } catch (error: any) {
    console.error("Error adding product media:", error);
    res.status(500).json({ error: "Error al agregar medio" });
  }
};

export const deleteProductMedia: RequestHandler = async (req, res) => {
  try {
    const parsedId = uuidSchema.safeParse(req.params.mediaId);
    if (!parsedId.success) {
      res.status(400).json({ error: "Identificador de medio inválido" });
      return;
    }

    const { data, error } = await supabaseAdmin
      .from("product_media")
      .delete()
      .eq("id", parsedId.data)
      .select()
      .single();

    if (error || !data) {
      res.status(404).json({ error: "Medio no encontrado" });
      return;
    }

    res.json(data);
  } catch (error: any) {
    console.error("Error deleting product media:", error);
    res.status(500).json({ error: "Error al eliminar medio" });
  }
};

export const reorderProductMedia: RequestHandler = async (req, res) => {
  try {
    const parsed = reorderMediaSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Datos de reordenamiento inválidos" });
      return;
    }

    const { mediaId, newOrder } = parsed.data;

    const { data, error } = await supabaseAdmin
      .from("product_media")
      .update({ display_order: newOrder })
      .eq("id", mediaId)
      .select()
      .single();

    if (error || !data) {
      res.status(404).json({ error: "Medio no encontrado" });
      return;
    }

    res.json(data);
  } catch (error: any) {
    console.error("Error reordering product media:", error);
    res.status(500).json({ error: "Error al reordenar medios" });
  }
};

export const bulkAddProductMedia: RequestHandler = async (req, res) => {
  try {
    const parsed = bulkAddMediaSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || "Datos de galería inválidos",
      });
      return;
    }

    const { productId, mediaItems } = parsed.data;

    const { data: existingMedia } = await supabaseAdmin
      .from("product_media")
      .select("display_order")
      .eq("product_id", productId)
      .order("display_order", { ascending: false })
      .limit(1);

    const startOrder = (existingMedia?.[0]?.display_order ?? -1) + 1;

    const itemsToInsert = mediaItems.map((item, index) => ({
      product_id: productId,
      media_type: item.mediaType,
      media_url: item.mediaUrl,
      storage_path: item.storagePath,
      display_order: startOrder + index,
    }));

    const { data, error } = await supabaseAdmin
      .from("product_media")
      .insert(itemsToInsert)
      .select();

    if (error) throw error;

    res.status(201).json({
      message: `${data.length} archivos agregados correctamente`,
      data,
    });
  } catch (error: any) {
    console.error("Error bulk adding product media:", error);
    res.status(500).json({ error: "Error al agregar archivos en lote" });
  }
};
