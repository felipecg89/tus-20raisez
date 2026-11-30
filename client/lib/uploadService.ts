async function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;

        const maxDimension = 2048;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (blob) {
              const outReader = new FileReader();
              outReader.readAsDataURL(blob);
              outReader.onload = (e) => {
                resolve(e.target?.result as string);
              };
              outReader.onerror = () => reject(new Error("Failed to compress image"));
            } else {
              reject(new Error("Failed to compress image"));
            }
          },
          "image/jpeg",
          0.9
        );
      };
      img.onerror = () => reject(new Error("Failed to load image"));
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
  });
}

const ALLOWED_IMAGE_MIME = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

export async function uploadProductImage(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_MIME.has(file.type.toLowerCase())) {
    throw new Error("Formato no permitido. Usa imágenes JPG, PNG o WebP.");
  }

  const imageData = await compressImage(file);

  const response = await fetch("/api/upload/image", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      imageData,
      fileName: file.name.replace(/\.[^.]+$/, ".jpg"),
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || "Error al subir la imagen");
  }

  const result = await response.json();
  return result.url;
}

export interface MediaFile {
  id?: string;
  type: "image" | "video";
  url: string;
  path: string;
}

export async function uploadProductMedia(
  file: File,
  mediaType: "image" | "video" = "image"
): Promise<MediaFile> {
  if (mediaType !== "image" || !ALLOWED_IMAGE_MIME.has(file.type.toLowerCase())) {
    throw new Error("Solo se permiten fotografías verificadas (JPG, PNG o WebP).");
  }

  const mediaData = await compressImage(file);

  const response = await fetch("/api/upload/image", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      imageData: mediaData,
      fileName: file.name.replace(/\.[^.]+$/, ".jpg"),
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || "Error al subir la imagen");
  }

  const result = await response.json();

  return {
    type: "image",
    url: result.url,
    path: result.path,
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
}

export async function batchUploadMedia(
  files: File[],
  options: BatchUploadOptions = {}
): Promise<BatchUploadResult> {
  const { onProgress, batchSize = 5 } = options;
  const successful: MediaFile[] = [];
  const failed: Array<{ file: File; error: string }> = [];

  const validFiles = files.filter((file) => {
    if (!ALLOWED_IMAGE_MIME.has(file.type.toLowerCase())) {
      failed.push({
        file,
        error: `Formato no soportado (${file.name}). Usa JPG, PNG o WebP.`,
      });
      return false;
    }
    if (file.size > 5 * 1024 * 1024) {
      failed.push({
        file,
        error: `Archivo mayor a 5MB (${file.name})`,
      });
      return false;
    }
    return true;
  });

  for (let i = 0; i < validFiles.length; i += batchSize) {
    const batch = validFiles.slice(i, i + batchSize);
    const batchResults = await Promise.allSettled(
      batch.map((file) => uploadProductMedia(file, "image"))
    );

    batchResults.forEach((result, idx) => {
      if (result.status === "fulfilled") {
        successful.push(result.value);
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

  return { successful, failed };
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
