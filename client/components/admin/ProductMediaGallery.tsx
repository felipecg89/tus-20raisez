import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Trash2, Upload, Image as ImageIcon, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  uploadProductMedia,
  deleteProductMedia,
  addProductMediaToAPI,
  deleteProductMediaFromAPI,
  MediaFile,
  batchUploadMedia,
  bulkAddProductMediaToAPI,
} from "@/lib/uploadService";

interface ProductMediaGalleryProps {
  productId?: string;
  mediaList: MediaFile[];
  onMediaAdded: (media: MediaFile) => void;
  onMediaRemoved: (identifier: string) => void;
}

export default function ProductMediaGallery({
  productId,
  mediaList,
  onMediaAdded,
  onMediaRemoved,
}: ProductMediaGalleryProps) {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [batchUploadActive, setBatchUploadActive] = useState(false);
  const [uploadErrors, setUploadErrors] = useState<Array<{ file: string; error: string }>>([]);

  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Selecciona una imagen válida (JPG, PNG o WebP)");
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      toast.error("La imagen original debe ser menor a 20MB");
      return;
    }

    try {
      setUploading(true);
      let media = await uploadProductMedia(file, "image");
      if (productId && productId !== "new") {
        media = await addProductMediaToAPI(productId, media);
      }
      onMediaAdded(media);
      toast.success("Fotografía agregada a la galería");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al subir la fotografía");
    } finally {
      setUploading(false);
    }
  };

  const handleBatchUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    try {
      setBatchUploadActive(true);
      setUploadErrors([]);
      setUploadProgress(0);

      const result = await batchUploadMedia(files, {
        onProgress: setUploadProgress,
        batchSize: 5,
      });

      let savedItems = result.successful;
      let persistFailed = false;
      if (productId && productId !== "new" && result.successful.length > 0) {
        try {
          const persisted = await bulkAddProductMediaToAPI(productId, result.successful);
          if (persisted.length > 0) {
            savedItems = persisted;
          }
        } catch {
          persistFailed = true;
          toast.error("Las fotos se subieron pero no pudieron registrarse en la base de datos");
        }
      }

      if (!persistFailed) {
        savedItems.forEach((media) => {
          onMediaAdded(media);
        });
      }

      if (result.failed.length > 0) {
        setUploadErrors(
          result.failed.map((f) => ({
            file: f.file.name,
            error: f.error,
          }))
        );
        toast.warning(
          `${result.successful.length} foto(s) subida(s), ${result.failed.length} rechazada(s)`
        );
      } else {
        toast.success(`${result.successful.length} foto(s) agregada(s) correctamente`);
      }
    } catch {
      toast.error("Error durante la carga por lotes");
    } finally {
      setBatchUploadActive(false);
      setUploadProgress(0);
    }
  };

  const handleDeleteMedia = async (media: MediaFile) => {
    if (!window.confirm("¿Eliminar esta fotografía de la galería?")) return;

    try {
      if (media.id) {
        await deleteProductMediaFromAPI(media.id);
      }
      if (media.path) {
        await deleteProductMedia(media.path).catch(() => undefined);
      }
      onMediaRemoved(media.id || media.path || media.url);
      toast.success("Fotografía eliminada");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al eliminar la fotografía");
    }
  };

  return (
    <Card className="bg-slate-700 border-slate-600">
      <CardHeader className="p-4 sm:p-6 pb-2">
        <CardTitle className="text-white text-lg">Galería de Fotografías</CardTitle>
      </CardHeader>
      <CardContent className="p-4 sm:p-6 pt-2">
        <div className="space-y-4">
          {/* Upload Buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleMediaUpload}
                disabled={uploading || batchUploadActive}
                className="hidden"
              />
              <div className="flex items-center justify-center w-full min-h-[46px] px-3 bg-blue-600 hover:bg-blue-700 rounded-xl cursor-pointer transition-colors text-white font-medium text-sm">
                <ImageIcon className="h-4 w-4 mr-1.5 shrink-0" />
                <span>{uploading ? "Subiendo..." : "Subir Foto"}</span>
              </div>
            </label>
            <label>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={handleBatchUpload}
                disabled={uploading || batchUploadActive}
                className="hidden"
              />
              <div className="flex items-center justify-center w-full min-h-[46px] px-3 bg-emerald-600 hover:bg-emerald-700 rounded-xl cursor-pointer transition-colors text-white font-medium text-sm">
                <Upload className="h-4 w-4 mr-1.5 shrink-0" />
                <span>{batchUploadActive ? "Cargando..." : "Subir Lote"}</span>
              </div>
            </label>
          </div>

          {/* Upload Progress */}
          {batchUploadActive && (
            <div className="space-y-1.5">
              <div className="w-full bg-slate-600 rounded-full h-2">
                <div
                  className="bg-emerald-500 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <p className="text-xs text-slate-300">{Math.round(uploadProgress)}% completado</p>
            </div>
          )}

          {/* Upload Errors */}
          {uploadErrors.length > 0 && (
            <div className="bg-red-900/20 border border-red-500/30 rounded-xl p-3">
              <div className="flex items-start gap-2 mb-2">
                <AlertCircle className="h-4 w-4 text-red-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-red-300 mb-1">
                    {uploadErrors.length} archivo(s) omitido(s)
                  </p>
                  <ul className="text-xs text-red-200 space-y-1">
                    {uploadErrors.slice(0, 3).map((err, idx) => (
                      <li key={idx}>• {err.file}: {err.error}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUploadErrors([])}
                className="text-xs text-red-300 hover:text-red-200 underline py-1"
              >
                Descartar aviso
              </button>
            </div>
          )}

          {/* Media Grid */}
          {mediaList.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {mediaList.map((media, idx) => {
                const canDelete = isAdmin || !media.id;
                return (
                  <div key={media.id || media.path || idx} className="relative">
                    <div className="relative w-full aspect-square bg-slate-800 rounded-xl overflow-hidden border border-slate-600">
                      <img
                        src={media.url}
                        alt={`Galería ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMedia(media)}
                          aria-label="Eliminar fotografía"
                          className="absolute top-1.5 right-1.5 w-9 h-9 rounded-lg bg-red-600/90 hover:bg-red-700 text-white flex items-center justify-center shadow"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-6 text-slate-400">
              <p className="text-sm">Sin fotografías adicionales aún</p>
              <p className="text-xs mt-1">Usa JPG, PNG o WebP (máx. 5 MB por foto)</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
