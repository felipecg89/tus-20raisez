import { RequestHandler } from "express";
import { z } from "zod";
import { supabaseAdmin } from "../lib/supabase";

const uploadBodySchema = z
  .object({
    imageData: z.string().min(32).max(7_200_000, "El archivo excede el límite permitido (5MB)"),
    fileName: z.string().max(255).optional(),
  })
  .strict();

const deleteBodySchema = z
  .object({
    path: z
      .string()
      .regex(
        /^products\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/,
        "Ruta de archivo no permitida"
      ),
  })
  .strict();

/**
 * Validador de firmas binarias completas (Magic Bytes) para imágenes legítimas
 */
function detectImageType(buffer: Buffer): { mime: string; ext: string } | null {
  if (buffer.length < 12) return null;

  // JPEG (FF D8 FF)
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }

  // PNG firma completa de 8 bytes (89 50 4E 47 0D 0A 1A 0A)
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }

  // WEBP (RIFF .... WEBP)
  if (
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }

  return null;
}

export const uploadImage: RequestHandler = async (req, res) => {
  try {
    const parsed = uploadBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || "Datos de imagen inválidos",
      });
    }

    const base64Data = parsed.data.imageData.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");
    if (!/^[A-Za-z0-9+/=\s]+$/.test(base64Data)) {
      return res.status(400).json({
        error: "Codificación de imagen inválida",
      });
    }

    const fileBuffer = Buffer.from(base64Data, "base64");

    // Límite estricto de tamaño: 5MB
    const MAX_FILE_SIZE = 5 * 1024 * 1024;
    if (fileBuffer.length > MAX_FILE_SIZE) {
      return res.status(400).json({
        error: "El archivo excede el tamaño máximo permitido (5MB)",
      });
    }

    // Inspección profunda de Magic Bytes (bloquea PHP, HTML, SVG y ejecutables)
    const detectedType = detectImageType(fileBuffer);
    if (!detectedType) {
      return res.status(400).json({
        error: "Formato no permitido. Solo se aceptan imágenes legítimas JPEG, PNG o WEBP.",
      });
    }

    const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    const path = `products/${uniqueSuffix}.${detectedType.ext}`;

    const { error } = await supabaseAdmin.storage
      .from("product-images")
      .upload(path, fileBuffer, {
        contentType: detectedType.mime,
        cacheControl: "31536000",
        upsert: false,
      });

    if (error) {
      return res.status(400).json({
        error: "Error al almacenar el archivo",
      });
    }

    const {
      data: { publicUrl },
    } = supabaseAdmin.storage.from("product-images").getPublicUrl(path);

    res.json({
      url: publicUrl,
      path: path,
      success: true,
    });
  } catch (error) {
    console.error("Upload error:", error);
    res.status(500).json({
      error: "Error interno al procesar el archivo",
    });
  }
};

export const deleteImage: RequestHandler = async (req, res) => {
  try {
    const parsed = deleteBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Ruta de archivo no permitida",
      });
    }

    const { path } = parsed.data;
    if (path.includes("..")) {
      return res.status(400).json({
        error: "Ruta de archivo no permitida",
      });
    }

    const { error } = await supabaseAdmin.storage
      .from("product-images")
      .remove([path]);

    if (error) {
      return res.status(400).json({
        error: "No se pudo eliminar el archivo",
      });
    }

    res.json({
      success: true,
      message: "Imagen eliminada exitosamente",
    });
  } catch (error) {
    console.error("Delete error:", error);
    res.status(500).json({
      error: "Error interno al eliminar el archivo",
    });
  }
};
