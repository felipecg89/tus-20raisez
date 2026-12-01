import { useEffect, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Trash2,
  Upload,
  Image as ImageIcon,
  AlertCircle,
  Check,
  X,
  ZoomIn,
  ShieldCheck,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  deleteProductMedia,
  deleteProductMediaFromAPI,
  MediaFile,
  batchUploadMedia,
  bulkAddProductMediaToAPI,
  validateImageFile,
  formatBytes,
} from "@/lib/uploadService";

interface StagedPhoto {
  localId: string;
  file: File;
  previewUrl: string;
  selected: boolean;
  detectedExt: string;
}

const MAX_STAGED_PHOTOS = 30;

interface ProductMediaGalleryProps {
  productId?: string;
  mediaList: MediaFile[];
  mainImageUrl?: string;
  onMediaAdded: (media: MediaFile) => void;
  onMediaRemoved: (identifier: string) => void;
  onSetAsMainImage?: (url: string) => void;
  onPendingCountChange?: (count: number) => void;
}

export default function ProductMediaGallery({
  productId,
  mediaList,
  mainImageUrl,
  onMediaAdded,
  onMediaRemoved,
  onSetAsMainImage,
  onPendingCountChange,
}: ProductMediaGalleryProps) {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [stagedPhotos, setStagedPhotos] = useState<StagedPhoto[]>([]);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [batchUploadActive, setBatchUploadActive] = useState(false);
  const [uploadErrors, setUploadErrors] = useState<Array<{ file: string; error: string }>>([]);
  const [lightbox, setLightbox] = useState<{ url: string; title: string } | null>(null);

  const stagedRef = useRef<StagedPhoto[]>([]);
  stagedRef.current = stagedPhotos;

  useEffect(() => {
    onPendingCountChange?.(stagedPhotos.filter((p) => p.selected).length);
  }, [stagedPhotos, onPendingCountChange]);

  useEffect(() => {
    return () => {
      stagedRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, []);

  const handleStageFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    const remainingSlots = MAX_STAGED_PHOTOS - stagedPhotos.length;
    if (remainingSlots <= 0) {
      toast.warning(`La bandeja admite hasta ${MAX_STAGED_PHOTOS} fotos por lote. Sube o limpia primero.`);
      return;
    }

    const filesToProcess = files.slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      toast.warning(
        `Solo se cargaron ${remainingSlots} foto(s) (límite de ${MAX_STAGED_PHOTOS} en bandeja por lote).`
      );
    }

    const newStaged: StagedPhoto[] = [];
    const rejected: Array<{ file: string; error: string }> = [];

    for (const file of filesToProcess) {
      const check = await validateImageFile(file);
      if (!check.valid) {
        rejected.push({
          file: file.name,
          error: check.error || "Archivo bloqueado por seguridad.",
        });
        continue;
      }

      newStaged.push({
        localId: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        selected: true,
        detectedExt: (check.detectedExt || "img").toUpperCase(),
      });
    }

    if (newStaged.length > 0) {
      setStagedPhotos((prev) => [...prev, ...newStaged]);
      toast.info(
        `${newStaged.length} foto(s) lista(s) para revisar. Marca las que quieras subir.`
      );
    }

    if (rejected.length > 0) {
      setUploadErrors((prev) => [...rejected, ...prev]);
      toast.error(`${rejected.length} archivo(s) bloqueado(s) por seguridad o formato inválido.`);
    }
  };

  const toggleSelectStaged = (localId: string) => {
    setStagedPhotos((prev) =>
      prev.map((item) =>
        item.localId === localId ? { ...item, selected: !item.selected } : item
      )
    );
  };

  const selectAllStaged = (selected: boolean) => {
    setStagedPhotos((prev) => prev.map((item) => ({ ...item, selected })));
  };

  const removeStagedPhoto = (localId: string) => {
    setStagedPhotos((prev) => {
      const target = prev.find((item) => item.localId === localId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.localId !== localId);
    });
  };

  const clearStagedPhotos = () => {
    stagedPhotos.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    setStagedPhotos([]);
  };

  const handleUploadSelected = async () => {
    const selectedItems = stagedPhotos.filter((item) => item.selected);
    if (selectedItems.length === 0) {
      toast.warning("Marca al menos una fotografía para subir.");
      return;
    }

    try {
      setBatchUploadActive(true);
      setUploadErrors([]);
      setUploadProgress(0);

      const result = await batchUploadMedia(
        selectedItems.map((item) => item.file),
        {
          onProgress: setUploadProgress,
          batchSize: 5,
        }
      );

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

        const failedFileSet = new Set(result.failed.map((f) => f.file));
        const uploadedIds = new Set(
          selectedItems.filter((item) => !failedFileSet.has(item.file)).map((item) => item.localId)
        );

        setStagedPhotos((prev) => {
          prev.forEach((item) => {
            if (uploadedIds.has(item.localId)) {
              URL.revokeObjectURL(item.previewUrl);
            }
          });
          return prev.filter((item) => !uploadedIds.has(item.localId));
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
      } else if (result.successful.length > 0) {
        const savedInfo =
          result.totalOriginalBytes > 0 && result.totalCompressedBytes > 0
            ? ` (${formatBytes(result.totalOriginalBytes)} → ${formatBytes(result.totalCompressedBytes)} WebP HD)`
            : "";
        toast.success(`${result.successful.length} foto(s) subida(s) correctamente${savedInfo}`);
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

  const selectedCount = stagedPhotos.filter((p) => p.selected).length;

  return (
    <Card className="bg-slate-700 border-slate-600">
      <CardHeader className="p-4 sm:p-6 pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-white text-lg">Galería de Fotografías</CardTitle>
          <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-emerald-900/50 text-emerald-300 border border-emerald-500/30">
            <ShieldCheck className="h-3.5 w-3.5" />
            WebP HD + Filtro seguro
          </span>
        </div>
      </CardHeader>
      <CardContent className="p-4 sm:p-6 pt-2">
        <div className="space-y-4">
          {/* File Picker (Pre-upload Staging) */}
          <label className="block">
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={handleStageFiles}
              disabled={batchUploadActive}
              className="hidden"
            />
            <div className="flex flex-col items-center justify-center w-full py-4 px-4 bg-slate-800/80 hover:bg-slate-800 border-2 border-dashed border-emerald-500/50 hover:border-emerald-400 rounded-xl cursor-pointer transition-colors text-center">
              <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm">
                <ImageIcon className="h-5 w-5" />
                <span>Elegir Fotos para Previsualizar (1 o varias)</span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Primero las ves aquí, eliges cuáles sí van y luego las subes por lote en WebP HD
              </p>
            </div>
          </label>

          {/* Staging Tray (Pre-upload Visual Selector) */}
          {stagedPhotos.length > 0 && (
            <div className="bg-slate-800/90 border border-amber-500/40 rounded-xl p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-amber-300">
                    Bandeja de Selección ({selectedCount} de {stagedPhotos.length} marcada
                    {selectedCount === 1 ? "" : "s"})
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Toca cada foto para marcar/desmarcar antes de subir
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => selectAllStaged(true)}
                    disabled={batchUploadActive}
                    className="px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-200"
                  >
                    Todas
                  </button>
                  <button
                    type="button"
                    onClick={() => selectAllStaged(false)}
                    disabled={batchUploadActive}
                    className="px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-200"
                  >
                    Ninguna
                  </button>
                  <button
                    type="button"
                    onClick={clearStagedPhotos}
                    disabled={batchUploadActive}
                    className="px-2 py-1 rounded bg-red-900/50 hover:bg-red-800/70 text-red-200"
                  >
                    Limpiar
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[540px] overflow-y-auto pr-1">
                {stagedPhotos.map((item) => (
                  <div
                    key={item.localId}
                    className={`relative rounded-xl overflow-hidden border-2 transition-all ${
                      item.selected
                        ? "border-emerald-400 ring-2 ring-emerald-500/30"
                        : "border-slate-600 opacity-55"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSelectStaged(item.localId)}
                      disabled={batchUploadActive}
                      className="block w-full aspect-[4/3] bg-slate-900 text-left focus:outline-none"
                    >
                      <img
                        src={item.previewUrl}
                        alt={item.file.name}
                        className="w-full h-full object-cover"
                      />
                      <span
                        className={`absolute top-1.5 left-1.5 w-6 h-6 rounded-full flex items-center justify-center border shadow ${
                          item.selected
                            ? "bg-emerald-500 border-emerald-300 text-white"
                            : "bg-slate-900/80 border-slate-400 text-transparent"
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    </button>

                    {/* Top-right actions: Zoom & Remove */}
                    <div className="absolute top-1.5 right-1.5 flex gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setLightbox({
                            url: item.previewUrl,
                            title: `${item.file.name} (${formatBytes(item.file.size)})`,
                          })
                        }
                        aria-label="Ampliar vista previa"
                        className="w-7 h-7 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-white flex items-center justify-center shadow"
                      >
                        <ZoomIn className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeStagedPhoto(item.localId)}
                        disabled={batchUploadActive}
                        aria-label="Quitar de bandeja"
                        className="w-7 h-7 rounded-lg bg-red-600/90 hover:bg-red-700 text-white flex items-center justify-center shadow"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Footer info */}
                    <div className="bg-slate-900/90 px-2 py-1 flex items-center justify-between gap-1">
                      <span className="text-[10px] text-slate-300 truncate" title={item.file.name}>
                        {item.file.name}
                      </span>
                      <span className="text-[10px] text-emerald-300 shrink-0 font-medium">
                        {formatBytes(item.file.size)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <Button
                type="button"
                onClick={handleUploadSelected}
                disabled={batchUploadActive || selectedCount === 0}
                className="w-full min-h-[46px] bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                <Upload className="h-4 w-4 mr-2" />
                {batchUploadActive
                  ? `Optimizando y subiendo... ${Math.round(uploadProgress)}%`
                  : `Subir ${selectedCount} foto${selectedCount === 1 ? "" : "s"} seleccionada${selectedCount === 1 ? "" : "s"} (WebP HD)`}
              </Button>
            </div>
          )}

          {/* Upload Progress */}
          {batchUploadActive && (
            <div className="space-y-1.5">
              <div className="w-full bg-slate-600 rounded-full h-2">
                <div
                  className="bg-emerald-500 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <p className="text-xs text-slate-300">
                Comprimiendo a WebP HD y limpiando metadatos... {Math.round(uploadProgress)}%
              </p>
            </div>
          )}

          {/* Security / Upload Errors */}
          {uploadErrors.length > 0 && (
            <div className="bg-red-900/25 border border-red-500/40 rounded-xl p-3">
              <div className="flex items-start gap-2 mb-2">
                <AlertCircle className="h-4 w-4 text-red-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-red-300 mb-1">
                    {uploadErrors.length} archivo(s) bloqueado(s) u omitido(s)
                  </p>
                  <ul className="text-xs text-red-200 space-y-1">
                    {uploadErrors.slice(0, 5).map((err, idx) => (
                      <li key={idx}>
                        • <strong>{err.file}</strong>: {err.error}
                      </li>
                    ))}
                    {uploadErrors.length > 5 && (
                      <li>• y {uploadErrors.length - 5} archivo(s) más...</li>
                    )}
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

          {/* Uploaded Media Grid */}
          <div className="pt-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Fotos ya publicadas en la galería ({mediaList.length})
            </p>
            {mediaList.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {mediaList.map((media, idx) => {
                  const canDelete = isAdmin || !media.id;
                  const isMain = Boolean(mainImageUrl && mainImageUrl === media.url);
                  return (
                    <div key={media.id || media.path || idx} className="relative">
                      <div
                        className={`relative w-full aspect-[4/3] bg-slate-800 rounded-xl overflow-hidden border ${
                          isMain ? "border-amber-400 ring-2 ring-amber-400/30" : "border-slate-600"
                        }`}
                      >
                        <img
                          src={media.url}
                          alt={`Galería ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        {isMain && (
                          <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-bold shadow">
                            Portada
                          </span>
                        )}
                        <div className="absolute top-1.5 right-1.5 flex gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setLightbox({ url: media.url, title: `Galería #${idx + 1}` })
                            }
                            aria-label="Ver en grande"
                            className="w-8 h-8 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-white flex items-center justify-center shadow"
                          >
                            <ZoomIn className="h-4 w-4" />
                          </button>
                          {onSetAsMainImage && !isMain && (
                            <button
                              type="button"
                              onClick={() => {
                                onSetAsMainImage(media.url);
                                toast.success("Foto asignada como Imagen Principal (guarda cambios)");
                              }}
                              title="Usar como Imagen Principal"
                              aria-label="Usar como Imagen Principal"
                              className="w-8 h-8 rounded-lg bg-amber-500/90 hover:bg-amber-400 text-slate-950 flex items-center justify-center shadow"
                            >
                              <Star className="h-4 w-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteMedia(media)}
                              aria-label="Eliminar fotografía"
                              className="w-8 h-8 rounded-lg bg-red-600/90 hover:bg-red-700 text-white flex items-center justify-center shadow"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-6 text-slate-400 bg-slate-800/40 rounded-xl border border-slate-600/50">
                <p className="text-sm">Sin fotografías adicionales aún</p>
                <p className="text-xs mt-1">
                  Acepta originales de alta calidad hasta 20 MB (JPG, PNG o WebP)
                </p>
              </div>
            )}
          </div>
        </div>
      </CardContent>

      {/* Lightbox Modal for full-size inspection */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700">
              <p className="text-sm font-medium text-white truncate pr-4">{lightbox.title}</p>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Cerrar vista ampliada"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-3 bg-black flex items-center justify-center">
              <img
                src={lightbox.url}
                alt={lightbox.title}
                className="max-h-[75vh] max-w-full object-contain rounded"
              />
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
