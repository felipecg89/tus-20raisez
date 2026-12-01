export const MAX_ORIGINAL_IMAGE_BYTES = 20 * 1024 * 1024; // 20 MB original (cámaras/celulares HD)
export const MAX_COMPRESSED_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB máximo tras compresión (límite servidor/Storage)
export const MAX_IMAGE_DIMENSION = 2048; // 2K HD: nitidez profesional en pantallas Retina/4K
export const MIN_IMAGE_DIMENSION = 100; // Rechaza imágenes corruptas o diminutas
export const MAX_IMAGE_PIXELS = 60_000_000; // Protección anti-decompression bomb (60 MP)

const ALLOWED_IMAGE_MIME = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

export interface ImageSignatureResult {
  valid: boolean;
  detectedMime?: "image/jpeg" | "image/png" | "image/webp";
  detectedExt?: "jpg" | "png" | "webp";
  error?: string;
}

export interface CompressedImageResult {
  dataUrl: string;
  mime: "image/webp" | "image/jpeg";
  ext: "webp" | "jpg";
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
}

/**
 * Inspecciona los primeros 12 bytes reales (Magic Bytes) del archivo
 * para bloquear archivos renombrados/maliciosos (.php, .exe, .svg, .html, .pdf, etc.).
 */
export async function validateImageFile(file: File): Promise<ImageSignatureResult> {
  if (!file) {
    return { valid: false, error: "Archivo vacío" };
  }

  if (file.size === 0) {
    return { valid: false, error: "El archivo está vacío (0 bytes)." };
  }

  if (file.size > MAX_ORIGINAL_IMAGE_BYTES) {
    return {
      valid: false,
      error: `Archivo demasiado grande (${formatBytes(file.size)}). El máximo original permitido es 20 MB.`,
    };
  }

  try {
    const headerBuffer = await file.slice(0, 12).arrayBuffer();
    const bytes = new Uint8Array(headerBuffer);

    if (bytes.length < 12) {
      return {
        valid: false,
        error: "Archivo bloqueado: demasiado pequeño o corrupto para ser una fotografía válida.",
      };
    }

    // JPEG (FF D8 FF)
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return { valid: true, detectedMime: "image/jpeg", detectedExt: "jpg" };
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
      return { valid: true, detectedMime: "image/png", detectedExt: "png" };
    }

    // WEBP (RIFF .... WEBP)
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
      return { valid: true, detectedMime: "image/webp", detectedExt: "webp" };
    }

    return {
      valid: false,
      error:
        "Archivo bloqueado por seguridad: su firma binaria no corresponde a una imagen real JPG, PNG o WebP.",
    };
  } catch {
    return {
      valid: false,
      error: "No se pudo leer el archivo para verificar su seguridad.",
    };
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  mime: "image/webp" | "image/jpeg",
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(String(e.target?.result || ""));
    reader.onerror = () => reject(new Error("No se pudo procesar la imagen comprimida"));
    reader.readAsDataURL(blob);
  });
}

/**
 * Re-codifica la imagen en Canvas hacia WebP HD (con respaldo JPEG):
 * - Ahorra ~35% a 55% de espacio frente a JPEG manteniendo alta nitidez (hasta 2048px, calidad 0.85).
 * - Elimina metadatos EXIF (ubicación GPS, cámara) y cualquier código/payload oculto al final del archivo.
 */
async function compressImage(file: File): Promise<CompressedImageResult> {
  const signature = await validateImageFile(file);
  if (!signature.valid) {
    throw new Error(signature.error || "Imagen no válida");
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("El archivo está dañado o no es una imagen legible."));
      image.src = objectUrl;
    });

    const naturalW = img.naturalWidth || img.width;
    const naturalH = img.naturalHeight || img.height;

    if (naturalW < MIN_IMAGE_DIMENSION || naturalH < MIN_IMAGE_DIMENSION) {
      throw new Error(
        `Imagen demasiado pequeña (${naturalW}×${naturalH}px). Usa fotografías de al menos ${MIN_IMAGE_DIMENSION}×${MIN_IMAGE_DIMENSION}px.`
      );
    }

    if (naturalW * naturalH > MAX_IMAGE_PIXELS) {
      throw new Error("Resolución excesiva (> 60 MP). Reduce la imagen antes de subirla.");
    }

    let width = naturalW;
    let height = naturalH;

    if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
      if (width >= height) {
        height = Math.round((height * MAX_IMAGE_DIMENSION) / width);
        width = MAX_IMAGE_DIMENSION;
      } else {
        width = Math.round((width * MAX_IMAGE_DIMENSION) / height);
        height = MAX_IMAGE_DIMENSION;
      }
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("No se pudo inicializar el motor gráfico para optimizar la imagen.");
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, width, height);

    // Intentar WebP HD primero (mejor relación calidad/peso); respaldo a JPEG si el navegador no soporta WebP
    const webpQualities = [0.85, 0.78, 0.7];
    let finalBlob: Blob | null = null;
    let finalMime: "image/webp" | "image/jpeg" = "image/webp";

    for (const q of webpQualities) {
      const candidate = await canvasToBlobAsync(canvas, "image/webp", q);
      if (candidate && candidate.type === "image/webp") {
        finalBlob = candidate;
        finalMime = "image/webp";
        if (candidate.size <= MAX_COMPRESSED_IMAGE_BYTES) {
          break;
        }
      } else {
        break;
      }
    }

    if (!finalBlob || finalBlob.size > MAX_COMPRESSED_IMAGE_BYTES) {
      for (const q of [0.86, 0.78, 0.7]) {
        const candidate = await canvasToBlobAsync(canvas, "image/jpeg", q);
        if (candidate) {
          finalBlob = candidate;
          finalMime = "image/jpeg";
          if (candidate.size <= MAX_COMPRESSED_IMAGE_BYTES) {
            break;
          }
        }
      }
    }

    if (!finalBlob) {
      throw new Error("No se pudo comprimir la imagen.");
    }

    if (finalBlob.size > MAX_COMPRESSED_IMAGE_BYTES) {
      throw new Error(
        `Incluso optimizada (${formatBytes(finalBlob.size)}), la imagen supera el límite de 5 MB.`
      );
    }

    const dataUrl = await blobToDataUrl(finalBlob);
    const ext = finalMime === "image/webp" ? "webp" : "jpg";

    return {
      dataUrl,
      mime: finalMime,
      ext,
      originalBytes: file.size,
      compressedBytes: finalBlob.size,
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadProductImage(file: File): Promise<string> {
  const result = await uploadProductImageWithStats(file);
  return result.url;
}

export interface UploadedImageWithStats {
  url: string;
  path: string;
  originalBytes: number;
  compressedBytes: number;
  ext: "webp" | "jpg";
  width: number;
  height: number;
}

export async function uploadProductImageWithStats(file: File): Promise<UploadedImageWithStats> {
  if (file.type && !ALLOWED_IMAGE_MIME.has(file.type.toLowerCase())) {
    // Igual validamos firma binaria por si el SO omitió o alteró el MIME; si no es JPG/PNG/WebP se bloquea
    const sig = await validateImageFile(file);
    if (!sig.valid) {
      throw new Error(sig.error || "Formato no permitido. Usa imágenes JPG, PNG o WebP.");
    }
  }

  const compressed = await compressImage(file);

  const response = await fetch("/api/upload/image", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      imageData: compressed.dataUrl,
      fileName: file.name.replace(/\.[^.]+$/, `.${compressed.ext}`),
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || "Error al subir la imagen");
  }

  const result = await response.json();
  return {
    url: result.url,
    path: result.path,
    originalBytes: compressed.originalBytes,
    compressedBytes: compressed.compressedBytes,
    ext: compressed.ext,
    width: compressed.width,
    height: compressed.height,
  };
}

export interface MediaFile {
  id?: string;
  type: "image" | "video";
  url: string;
  path: string;
  originalBytes?: number;
  compressedBytes?: number;
}

export async function uploadProductMedia(
  file: File,
  mediaType: "image" | "video" = "image"
): Promise<MediaFile> {
  if (mediaType !== "image") {
    throw new Error("Solo se permiten fotografías verificadas (JPG, PNG o WebP).");
  }

  const uploaded = await uploadProductImageWithStats(file);

  return {
    type: "image",
    url: uploaded.url,
    path: uploaded.path,
    originalBytes: uploaded.originalBytes,
    compressedBytes: uploaded.compressedBytes,
  };
}

export async function addProductMediaToAPI(
  productId: string,
  media: MediaFile
): Promise<MediaFile> {
  const response = await fetch("/api/products/media", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      productId,
      mediaType: media.type,
      mediaUrl: media.url,
      storagePath: media.path,
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Error al registrar imagen en galería");
  }

  const saved = await response.json();
  return {
    id: saved.id ? String(saved.id) : media.id,
    type: media.type,
    url: saved.media_url || media.url,
    path: saved.storage_path || media.path,
    originalBytes: media.originalBytes,
    compressedBytes: media.compressedBytes,
  };
}

export async function deleteProductMediaFromAPI(mediaId: string): Promise<void> {
  const response = await fetch(`/api/products/media/${mediaId}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Error al eliminar registro de galería");
  }
}

export async function deleteProductMedia(path: string): Promise<void> {
  if (!path) return;
  const response = await fetch("/api/upload/image", {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ path }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || "Delete failed");
  }
}

export const deleteProductImage = deleteProductMedia;

export interface BatchUploadOptions {
  onProgress?: (progress: number) => void;
  batchSize?: number;
}

export interface BatchUploadResult {
  successful: MediaFile[];
  failed: Array<{ file: File; error: string }>;
  totalOriginalBytes: number;
  totalCompressedBytes: number;
}

export async function batchUploadMedia(
  files: File[],
  options: BatchUploadOptions = {}
): Promise<BatchUploadResult> {
  const { onProgress, batchSize = 5 } = options;
  const successful: MediaFile[] = [];
  const failed: Array<{ file: File; error: string }> = [];
  let totalOriginalBytes = 0;
  let totalCompressedBytes = 0;

  const validFiles: File[] = [];
  for (const file of files) {
    const sig = await validateImageFile(file);
    if (!sig.valid) {
      failed.push({
        file,
        error: sig.error || `Archivo bloqueado (${file.name}).`,
      });
      continue;
    }
    validFiles.push(file);
  }

  for (let i = 0; i < validFiles.length; i += batchSize) {
    const batch = validFiles.slice(i, i + batchSize);
    const batchResults = await Promise.allSettled(
      batch.map((file) => uploadProductMedia(file, "image"))
    );

    batchResults.forEach((result, idx) => {
      if (result.status === "fulfilled") {
        successful.push(result.value);
        totalOriginalBytes += result.value.originalBytes || batch[idx].size;
        totalCompressedBytes += result.value.compressedBytes || 0;
      } else {
        failed.push({
          file: batch[idx],
          error: result.reason?.message || "Error al subir archivo",
        });
      }
    });

    if (onProgress) {
      const totalProcessed = successful.length + failed.length;
      const progress = (totalProcessed / Math.max(1, files.length)) * 100;
      onProgress(Math.min(progress, 99));
    }
  }

  if (onProgress) {
    onProgress(100);
  }

  return { successful, failed, totalOriginalBytes, totalCompressedBytes };
}

export async function bulkAddProductMediaToAPI(
  productId: string,
  mediaItems: MediaFile[]
): Promise<MediaFile[]> {
  const response = await fetch("/api/products/media/bulk", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      productId,
      mediaItems: mediaItems.map((media) => ({
        mediaType: media.type,
        mediaUrl: media.url,
        storagePath: media.path,
      })),
    }),
  });

  if (!response.ok) {
    throw new Error("Failed to add media to database");
  }

  const json = await response.json();
  const rows = Array.isArray(json?.data) ? json.data : [];
  return rows.map((row: any, idx: number) => ({
    id: row.id ? String(row.id) : undefined,
    type: row.media_type || mediaItems[idx]?.type || "image",
    url: row.media_url || mediaItems[idx]?.url || "",
    path: row.storage_path || mediaItems[idx]?.path || "",
  }));
}
