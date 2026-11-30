import { RequestHandler } from "express";
import { z } from "zod";
import { ContentBlock } from "@shared/api";
import { supabase, supabaseAdmin } from "../lib/supabase";

const slugSchema = z.string().trim().regex(/^[a-zA-Z0-9_-]{1,64}$/, "Identificador inválido");

const createContentSchema = z
  .object({
    section: slugSchema,
    key: slugSchema,
    value: z.string().trim().min(1).max(10_000),
  })
  .strict();

const updateContentSchema = z
  .object({
    section: slugSchema.optional(),
    key: slugSchema.optional(),
    value: z.string().trim().min(1).max(10_000),
  })
  .strict();

let inMemoryContentBlocks: ContentBlock[] = [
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
  {
    id: "hero-cta",
    section: "hero",
    key: "ctaText",
    value: "Consultar Propiedades y Trámites",
    updatedAt: new Date().toISOString(),
  },
  {
    id: "legal-banner",
    section: "legal",
    key: "bannerNotice",
    value:
      "Actualización 2026: Convenios consulares vigentes para poderes notariales y pensiones IMSS desde EE. UU.",
    updatedAt: new Date().toISOString(),
  },
];

export const getContent: RequestHandler = async (req, res) => {
  const section = typeof req.query.section === "string" ? req.query.section : undefined;

  try {
    let query = supabase.from("site_content").select("*");
    if (section) {
      const parsedSection = slugSchema.safeParse(section);
      if (parsedSection.success) {
        query = query.eq("section", parsedSection.data);
      }
    }
    const { data, error } = await query;

    if (!error && Array.isArray(data) && data.length > 0) {
      const mapped = data.map((d: any) => ({
        id: d.id,
        section: d.section,
        key: d.key,
        value: d.value,
        updatedAt: d.updated_at,
      }));
      return res.json(mapped);
    }
  } catch (e) {
    console.warn("Supabase site_content fallback:", e);
  }

  const filtered = section
    ? inMemoryContentBlocks.filter((c) => c.section === section)
    : inMemoryContentBlocks;
  return res.json(filtered);
};

export const getContentBlock: RequestHandler = async (req, res) => {
  const parsedId = slugSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ error: "Identificador inválido" });
  }
  const id = parsedId.data;

  try {
    const { data, error } = await supabase
      .from("site_content")
      .select("*")
      .eq("id", id)
      .single();

    if (!error && data) {
      return res.json({
        id: data.id,
        section: data.section,
        key: data.key,
        value: data.value,
        updatedAt: data.updated_at,
      });
    }
  } catch {
    // Fallback
  }

  const block = inMemoryContentBlocks.find((c) => c.id === id);
  if (!block) {
    return res.status(404).json({ error: "Bloque de contenido no encontrado" });
  }
  return res.json(block);
};

export const updateContent: RequestHandler = async (req, res) => {
  const parsedId = slugSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ error: "Identificador inválido" });
  }
  const id = parsedId.data;

  const parsed = updateContentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || "Datos de contenido inválidos",
    });
  }

  const { value, section, key } = parsed.data;

  try {
    const { data, error } = await supabaseAdmin
      .from("site_content")
      .upsert({
        id,
        section: section || "general",
        key: key || id,
        value,
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (!error && data) {
      return res.json({
        id: data.id,
        section: data.section,
        key: data.key,
        value: data.value,
        updatedAt: data.updated_at,
      });
    }
  } catch (e) {
    console.error("Error upserting site_content in Supabase:", e);
  }

  const blockIndex = inMemoryContentBlocks.findIndex((c) => c.id === id);
  if (blockIndex === -1) {
    if (inMemoryContentBlocks.length >= 100) {
      return res.status(429).json({ error: "Límite de bloques alcanzado" });
    }
    const newBlock: ContentBlock = {
      id,
      section: section || "general",
      key: key || id,
      value,
      updatedAt: new Date().toISOString(),
    };
    inMemoryContentBlocks.push(newBlock);
    return res.json(newBlock);
  }

  inMemoryContentBlocks[blockIndex] = {
    ...inMemoryContentBlocks[blockIndex],
    value,
    updatedAt: new Date().toISOString(),
  };
  return res.json(inMemoryContentBlocks[blockIndex]);
};

export const createContent: RequestHandler = async (req, res) => {
  const parsed = createContentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || "section, key y value son requeridos",
    });
  }

  const { section, key, value } = parsed.data;
  const id = `${section}-${key}`;

  try {
    const { data, error } = await supabaseAdmin
      .from("site_content")
      .upsert({
        id,
        section,
        key,
        value,
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (!error && data) {
      return res.status(201).json({
        id: data.id,
        section: data.section,
        key: data.key,
        value: data.value,
        updatedAt: data.updated_at,
      });
    }
  } catch (e) {
    console.error("Error creating content in Supabase:", e);
  }

  if (inMemoryContentBlocks.length >= 100) {
    return res.status(429).json({ error: "Límite de bloques alcanzado" });
  }

  const newBlock: ContentBlock = {
    id,
    section,
    key,
    value,
    updatedAt: new Date().toISOString(),
  };

  inMemoryContentBlocks.push(newBlock);
  return res.status(201).json(newBlock);
};

export const deleteContent: RequestHandler = async (req, res) => {
  const parsedId = slugSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ error: "Identificador inválido" });
  }
  const id = parsedId.data;

  try {
    await supabaseAdmin.from("site_content").delete().eq("id", id);
  } catch {
    // Fallback
  }

  inMemoryContentBlocks = inMemoryContentBlocks.filter((c) => c.id !== id);
  return res.json({ success: true, id });
};
