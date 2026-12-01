import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Product, ProductCategory, PRODUCT_CATEGORIES, ProductType, PRODUCT_TYPES } from "@shared/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Trash2, Upload, X, ArrowLeft, Save } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  uploadProductImageWithStats,
  bulkAddProductMediaToAPI,
  MediaFile,
  validateImageFile,
  formatBytes,
} from "@/lib/uploadService";
import { PRIVATE_ROUTES } from "@/lib/routes";
import ProductMediaGallery from "@/components/admin/ProductMediaGallery";

export default function AdminProductDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [mediaList, setMediaList] = useState<MediaFile[]>([]);
  const [geocodeLog, setGeocodeLog] = useState<{ type: "error" | "success"; message: string; details?: string } | null>(null);
  
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: "",
    city: "",
    state: "",
    postalCode: "",
    neighborhood: "",
    address: "",
    streetType: "calle" as "calle" | "privada" | "avenida" | "carretera" | "otro",
    streetName: "",
    exteriorNumber: "",
    interiorNumber: "",
    locality: "",
    latitude: "",
    longitude: "",
    type: "casa" as ProductType,
    category: "compra" as ProductCategory,
    capacity: "",
    rentalPeriod: "mensual" as "evento" | "dia" | "mensual" | "anual",
    image: "",
    features: "",
    bedrooms: "",
    bathrooms: "",
    area: "",
    floors: "",
    isCommercial: false,
  });
  const [imagePreview, setImagePreview] = useState("");
  const [pendingMainFile, setPendingMainFile] = useState<File | null>(null);
  const [pendingMainPreview, setPendingMainPreview] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pendingGalleryCount, setPendingGalleryCount] = useState(0);

  useEffect(() => {
    return () => {
      if (pendingMainPreview) {
        URL.revokeObjectURL(pendingMainPreview);
      }
    };
  }, [pendingMainPreview]);

  useEffect(() => {
    fetchProduct();
  }, [id]);

  const fetchProduct = async () => {
    try {
      setLoading(true);

      // If creating new product, skip fetching
      if (id === "new") {
        setLoading(false);
        return;
      }

      const response = await fetch(`/api/products/${id}`);
      if (!response.ok) throw new Error("Producto no encontrado");

      const data: Product = await response.json();
      setProduct(data);

      // Convert legacy category format to new format
      let category = data.category as ProductCategory;
      if ((category as any).includes("venta")) {
        category = "compra";
      } else if ((category as any).includes("renta")) {
        category = "renta";
      }

      setFormData({
        name: data.name,
        description: data.description,
        price: data.price.toString(),
        city: data.city,
        state: data.state || "",
        postalCode: data.postalCode || "",
        neighborhood: data.neighborhood || "",
        address: data.address || "",
        streetType: data.streetType || "calle",
        streetName: data.streetName || "",
        exteriorNumber: data.exteriorNumber || "",
        interiorNumber: data.interiorNumber || "",
        locality: data.locality || "",
        latitude: data.latitude?.toString() || "",
        longitude: data.longitude?.toString() || "",
        type: data.type,
        category: category,
        capacity: (data as any).capacity?.toString() || "",
        rentalPeriod: (data as any).rentalPeriod || "mensual",
        image: data.image,
        features: data.features.join(", "),
        bedrooms: (data as any).bedrooms?.toString() || "",
        bathrooms: (data as any).bathrooms?.toString() || "",
        area: (data as any).area?.toString() || "",
        floors: (data as any).floors?.toString() || "",
        isCommercial: (data as any).isCommercial || false,
      });
      setImagePreview(data.image);

      try {
        const mediaResp = await fetch(`/api/products/${id}/media`);
        if (mediaResp.ok) {
          const mediaJson = await mediaResp.json();
          const rawMedia = Array.isArray(mediaJson?.data)
            ? mediaJson.data
            : Array.isArray(mediaJson)
              ? mediaJson
              : [];
          setMediaList(
            rawMedia.map((m: any) => ({
              id: m.id ? String(m.id) : undefined,
              type: m.media_type === "video" ? "video" : "image",
              url: m.media_url || m.url || "",
              path: m.storage_path || m.path || "",
            }))
          );
        }
      } catch {
        setMediaList([]);
      }
    } catch (error) {
      console.error("Error fetching product:", error);
      toast.error("Error al cargar el producto");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectMainImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const check = await validateImageFile(file);
    if (!check.valid) {
      toast.error(check.error || "Archivo bloqueado: selecciona una imagen válida JPG, PNG o WebP.");
      return;
    }

    if (pendingMainPreview) {
      URL.revokeObjectURL(pendingMainPreview);
    }
    const localUrl = URL.createObjectURL(file);
    setPendingMainFile(file);
    setPendingMainPreview(localUrl);
    toast.info("Vista previa lista. Confirma para optimizar y subir en WebP HD.");
  };

  const handleConfirmMainImageUpload = async () => {
    if (!pendingMainFile) return;

    try {
      setUploading(true);
      const result = await uploadProductImageWithStats(pendingMainFile);
      setFormData((prev) => ({ ...prev, image: result.url }));
      setImagePreview(result.url);
      if (pendingMainPreview) {
        URL.revokeObjectURL(pendingMainPreview);
      }
      setPendingMainFile(null);
      setPendingMainPreview("");
      toast.success(
        `Portada subida en ${result.ext.toUpperCase()} HD (${formatBytes(result.originalBytes)} → ${formatBytes(result.compressedBytes)})`
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al subir la imagen");
    } finally {
      setUploading(false);
    }
  };

  const handleCancelMainImagePreview = () => {
    if (pendingMainPreview) {
      URL.revokeObjectURL(pendingMainPreview);
    }
    setPendingMainFile(null);
    setPendingMainPreview("");
  };

  const handleSave = async () => {
    setSaveError(null);
    const errors: Record<string, string> = {};
    const trimmedName = formData.name.trim();
    const trimmedDesc = formData.description.trim();
    const trimmedCity = formData.city.trim();
    const parsedPrice = parseFloat(String(formData.price).replace(/,/g, ""));

    if (trimmedName.length < 3) errors.name = "Ingresa un nombre de al menos 3 caracteres";
    if (trimmedDesc.length < 5) errors.description = "Ingresa una descripción de al menos 5 caracteres";
    if (trimmedCity.length < 2) errors.city = "Ingresa una ciudad válida (mínimo 2 caracteres)";
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0 || parsedPrice > 100_000_000) {
      errors.price = "Ingresa un precio válido mayor a 0";
    }

    if (formData.latitude.trim()) {
      const latCheck = parseFloat(formData.latitude);
      if (!Number.isFinite(latCheck) || latCheck < -90 || latCheck > 90) {
        errors.latitude = "Latitud inválida (debe estar entre -90 y 90)";
      }
    }
    if (formData.longitude.trim()) {
      const lngCheck = parseFloat(formData.longitude);
      if (!Number.isFinite(lngCheck) || lngCheck < -180 || lngCheck > 180) {
        errors.longitude = "Longitud inválida (debe estar entre -180 y 180)";
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      const missingLabels: string[] = [];
      if (errors.name) missingLabels.push("Nombre (mín. 3)");
      if (errors.description) missingLabels.push("Descripción (mín. 5)");
      if (errors.city) missingLabels.push("Ciudad (mín. 2)");
      if (errors.price) missingLabels.push("Precio (> 0)");
      if (errors.latitude) missingLabels.push("Latitud");
      if (errors.longitude) missingLabels.push("Longitud");
      const msg = `Revisa estos campos: ${missingLabels.join(", ")}`;
      setSaveError(msg);
      toast.error(msg);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (pendingGalleryCount > 0) {
      const proceedWithoutGallery = window.confirm(
        `Tienes ${pendingGalleryCount} foto(s) marcada(s) en la bandeja de galería sin subir.\n\nPresiona "Cancelar" para subirlas primero, o "Aceptar" para guardar la propiedad sin ellas.`
      );
      if (!proceedWithoutGallery) {
        return;
      }
    }

    setFieldErrors({});

    try {
      setSaving(true);

      // Si el usuario eligió portada en vista previa pero no dio clic en "Confirmar y Subir", la subimos automáticamente
      let finalImageUrl = formData.image;
      if (pendingMainFile) {
        try {
          setUploading(true);
          const uploadedMain = await uploadProductImageWithStats(pendingMainFile);
          finalImageUrl = uploadedMain.url;
          setFormData((prev) => ({ ...prev, image: uploadedMain.url }));
          setImagePreview(uploadedMain.url);
          if (pendingMainPreview) URL.revokeObjectURL(pendingMainPreview);
          setPendingMainFile(null);
          setPendingMainPreview("");
        } catch (imgErr) {
          const imgMsg =
            imgErr instanceof Error ? imgErr.message : "No se pudo subir la imagen principal";
          setSaveError(`Error al subir la portada: ${imgMsg}`);
          toast.error(`Error al subir la portada: ${imgMsg}`);
          return;
        } finally {
          setUploading(false);
        }
      }

      // Build full address from components
      const fullAddress = [
        formData.streetName &&
          formData.streetType.charAt(0).toUpperCase() + formData.streetType.slice(1),
        formData.streetName,
        formData.exteriorNumber && `#${formData.exteriorNumber}`,
        formData.interiorNumber && `Int. ${formData.interiorNumber}`,
        formData.locality,
        trimmedCity,
        formData.state,
      ]
        .filter(Boolean)
        .join(", ");

      const toSafeNum = (val: string, integer = false) => {
        if (!val || !String(val).trim()) return 0;
        const n = integer ? parseInt(val, 10) : parseFloat(val);
        return Number.isFinite(n) && n >= 0 ? n : 0;
      };

      const parsedLat = formData.latitude ? parseFloat(formData.latitude) : undefined;
      const parsedLng = formData.longitude ? parseFloat(formData.longitude) : undefined;
      const parsedCapacity = formData.capacity ? parseInt(formData.capacity, 10) : undefined;

      const payload = {
        name: trimmedName,
        description: trimmedDesc,
        price: parsedPrice,
        city: trimmedCity,
        state: formData.state.trim() || undefined,
        postalCode: formData.postalCode.trim() || undefined,
        neighborhood: formData.neighborhood.trim() || undefined,
        address: fullAddress || undefined,
        streetType: formData.streetName.trim() ? formData.streetType : undefined,
        streetName: formData.streetName.trim() || undefined,
        exteriorNumber: formData.exteriorNumber.trim() || undefined,
        interiorNumber: formData.interiorNumber.trim() || undefined,
        locality: formData.locality.trim() || undefined,
        latitude: Number.isFinite(parsedLat) ? parsedLat : undefined,
        longitude: Number.isFinite(parsedLng) ? parsedLng : undefined,
        type: formData.type,
        category: formData.category,
        capacity: Number.isFinite(parsedCapacity) ? parsedCapacity : undefined,
        rentalPeriod: formData.category === "renta" ? formData.rentalPeriod : undefined,
        image: finalImageUrl,
        features: formData.features
          .split(",")
          .map((f) => f.trim())
          .filter((f) => f),
        bedrooms: toSafeNum(formData.bedrooms, true),
        bathrooms: toSafeNum(formData.bathrooms, false),
        area: toSafeNum(formData.area, false),
        floors: toSafeNum(formData.floors, true),
        isCommercial: formData.isCommercial,
      };

      const method = id === "new" ? "POST" : "PUT";
      const url = id === "new" ? "/api/products" : `/api/products/${id}`;

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => null);
        const detail =
          errBody?.error ||
          errBody?.message ||
          `Error HTTP ${response.status} al ${id === "new" ? "crear" : "actualizar"} la propiedad`;
        throw new Error(detail);
      }

      const savedProduct = await response.json().catch(() => null);
      if (id === "new" && savedProduct?.id && mediaList.length > 0) {
        await bulkAddProductMediaToAPI(String(savedProduct.id), mediaList).catch(() => {
          toast.warning("Propiedad creada, pero revisa la galería de fotos.");
        });
      }

      toast.success(
        id === "new" ? "Propiedad creada correctamente" : "Propiedad actualizada correctamente"
      );
      navigate(PRIVATE_ROUTES.admin, { state: { tab: "products" } });
    } catch (error) {
      console.error("Error saving product:", error);
      const message = error instanceof Error ? error.message : "Error al guardar el producto";
      setSaveError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const handleGeocodeAddress = async () => {
    try {
      setGeocodeLog(null);

      if (!formData.streetName || !formData.city || !formData.state) {
        setGeocodeLog({
          type: "error",
          message: "Campos requeridos incompletos",
          details: "Por favor completa: Nombre de la Calle, Ciudad y Estado"
        });
        toast.error("Por favor completa: Calle, Ciudad y Estado");
        return;
      }

      toast.loading("Buscando coordenadas...");

      // Try multiple address formats (fallback strategy)
      const addressVariations = [
        // Full address with all details
        [
          formData.streetType.charAt(0).toUpperCase() + formData.streetType.slice(1),
          formData.streetName,
          formData.exteriorNumber,
          formData.neighborhood,
          formData.locality,
          formData.city,
          formData.state
        ].filter(Boolean).join(", "),

        // Simplified: Calle + Número + Localidad + Ciudad + Estado
        [
          formData.streetName,
          formData.exteriorNumber,
          formData.locality,
          formData.city,
          formData.state
        ].filter(Boolean).join(", "),

        // Even simpler: Calle + Ciudad + Estado
        [
          formData.streetName,
          formData.city,
          formData.state
        ].filter(Boolean).join(", "),

        // Localidad + Ciudad + Estado (for neighborhoods)
        [
          formData.locality || formData.neighborhood,
          formData.city,
          formData.state
        ].filter(Boolean).join(", ")
      ];

      let result = null;
      let lastError = null;
      let attemptedAddresses = [];

      // Try each variation
      for (const address of addressVariations) {
        attemptedAddresses.push(address);

        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`,
            { headers: { Accept: "application/json" } }
          );

          if (!response.ok) continue;

          const data = await response.json();
          if (data && data.length > 0) {
            result = data[0];
            break;
          }
        } catch (e) {
          lastError = e;
          continue;
        }

        // Small delay between attempts
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      if (!result) {
        const errorDetails = `
🔍 Intentos de búsqueda:
${attemptedAddresses.map((addr, i) => `${i + 1}. ${addr}`).join('\n')}

❌ Ninguna coincidencia fue encontrada

Posibles causas:
• La dirección es muy específica o local
• Hay errores de ortografía
• El nombre de la calle está registrado diferente
• Es una dirección nueva o no catalogada

Soluciones:
1️⃣ Busca en Google Maps: https://maps.google.com
2️⃣ Click derecho en la ubicación
3️⃣ Copia las coordenadas (lat, lon)
4️⃣ Pégalas manualmente en Latitud y Longitud
        `.trim();

        setGeocodeLog({
          type: "error",
          message: "Ubicación no encontrada en ningún intento",
          details: errorDetails
        });

        toast.error("No se encontraron coordenadas. Usa Google Maps para obtenerlas manualmente.");
        return;
      }

      const { lat, lon, display_name } = result;

      setGeocodeLog({
        type: "success",
        message: "✅ Ubicación encontrada exitosamente",
        details: `📍 ${display_name}\n📌 Latitud: ${lat}\n📌 Longitud: ${lon}`
      });

      setFormData({
        ...formData,
        latitude: parseFloat(lat).toFixed(4),
        longitude: parseFloat(lon).toFixed(4)
      });

      toast.success(`Coordenadas encontradas: ${lat}, ${lon}`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Error desconocido";

      setGeocodeLog({
        type: "error",
        message: "Error al procesar la geocodificación",
        details: `⚠️ ${errorMessage}\n\nSolución: Obtén las coordenadas manualmente en:\nhttps://maps.google.com`
      });

      console.error("Geocoding error:", error);
      toast.error("Error técnico. Ingresa las coordenadas manualmente.");
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("¿Estás seguro de que quieres eliminar este producto? Esta acción no se puede deshacer.")) {
      return;
    }

    try {
      const response = await fetch(`/api/products/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Error deleting product");

      toast.success("Producto eliminado correctamente");
      navigate(PRIVATE_ROUTES.admin, { state: { tab: "productos" } });
    } catch (error) {
      console.error("Error:", error);
      toast.error("Error al eliminar el producto");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 p-6 flex items-center justify-center">
        <p className="text-white text-lg">Cargando producto...</p>
      </div>
    );
  }

  if (!product && id !== "new") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 p-6">
        <div className="max-w-4xl mx-auto">
          <Button
            onClick={() => navigate(PRIVATE_ROUTES.admin)}
            variant="outline"
            className="mb-4 text-white border-slate-600 hover:bg-slate-700"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver
          </Button>
          <Card className="bg-slate-700 border-slate-600">
            <CardContent className="pt-6">
              <p className="text-center text-slate-400">Producto no encontrado</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 p-3 sm:p-5 lg:p-6">
      <div className="max-w-[1600px] mx-auto">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 sm:mb-6">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <Button
              onClick={() => navigate(PRIVATE_ROUTES.admin)}
              variant="outline"
              className="text-white border-slate-600 hover:bg-slate-700 shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl md:text-3xl font-bold text-white leading-snug truncate">
                {id === "new" ? "Crear Nueva Propiedad" : product?.name}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300">
                Los campos marcados con <span className="text-red-400 font-bold">*</span> son obligatorios. Todos los demás son opcionales.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              onClick={() => navigate(PRIVATE_ROUTES.admin)}
              className="bg-slate-600 hover:bg-slate-500 text-white"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSave}
              disabled={saving || uploading}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
            >
              <Save className="h-4 w-4 mr-2" />
              {saving ? "Guardando..." : id === "new" ? "Crear Propiedad" : "Guardar Cambios"}
            </Button>
          </div>
        </div>

        {saveError && (
          <Alert className="mb-5 bg-red-900/35 border-2 border-red-500/70">
            <AlertDescription className="text-red-200 text-sm font-medium">
              ⚠️ <strong>No se pudo guardar:</strong> {saveError}
            </AlertDescription>
          </Alert>
        )}

        {/* Main Content Grid — Full-width 7/5 layout */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Column - Form */}
          <div className="xl:col-span-7 space-y-6">
            {/* Basic Information */}
            <Card className="bg-slate-700 border-slate-600">
              <CardHeader className="pb-3">
                <CardTitle className="text-white">Información Básica</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-200 mb-1.5">
                    Nombre de la Propiedad <span className="text-red-400 font-bold">*</span>
                  </label>
                  <Input
                    value={formData.name}
                    onChange={(e) => {
                      setFormData({ ...formData, name: e.target.value });
                      if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: "" }));
                    }}
                    placeholder="Ej: Casa Residencial en Col. Centro, Zacatecas"
                    className={`bg-slate-600 text-white placeholder-slate-400 ${
                      fieldErrors.name ? "border-2 border-red-400" : "border-slate-500"
                    }`}
                  />
                  {fieldErrors.name && (
                    <p className="text-xs text-red-300 mt-1">{fieldErrors.name}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-200 mb-1.5">
                    Descripción <span className="text-red-400 font-bold">*</span>
                  </label>
                  <Textarea
                    value={formData.description}
                    onChange={(e) => {
                      setFormData({ ...formData, description: e.target.value });
                      if (fieldErrors.description)
                        setFieldErrors((p) => ({ ...p, description: "" }));
                    }}
                    placeholder="Describe distribución, acabados, ubicación y beneficios..."
                    className={`bg-slate-600 text-white placeholder-slate-400 min-h-24 ${
                      fieldErrors.description ? "border-2 border-red-400" : "border-slate-500"
                    }`}
                  />
                  {fieldErrors.description && (
                    <p className="text-xs text-red-300 mt-1">{fieldErrors.description}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="sm:col-span-2 lg:col-span-2">
                    <label className="block text-sm font-medium text-slate-200 mb-1.5">
                      Ciudad <span className="text-red-400 font-bold">*</span>
                    </label>
                    <Input
                      value={formData.city}
                      onChange={(e) => {
                        setFormData({ ...formData, city: e.target.value });
                        if (fieldErrors.city) setFieldErrors((p) => ({ ...p, city: "" }));
                      }}
                      placeholder="Ej: Zacatecas, Guadalupe, Aguascalientes"
                      className={`bg-slate-600 text-white placeholder-slate-400 ${
                        fieldErrors.city ? "border-2 border-red-400" : "border-slate-500"
                      }`}
                    />
                    {fieldErrors.city && (
                      <p className="text-xs text-red-300 mt-1">{fieldErrors.city}</p>
                    )}
                  </div>
                  <div className="sm:col-span-2 lg:col-span-2">
                    <label className="block text-sm font-medium text-slate-200 mb-1.5">
                      Precio (USD) <span className="text-red-400 font-bold">*</span>
                    </label>
                    <Input
                      type="number"
                      min="1"
                      step="any"
                      value={formData.price}
                      onChange={(e) => {
                        setFormData({ ...formData, price: e.target.value });
                        if (fieldErrors.price) setFieldErrors((p) => ({ ...p, price: "" }));
                      }}
                      placeholder="Ej: 145000"
                      className={`bg-slate-600 text-white placeholder-slate-400 ${
                        fieldErrors.price ? "border-2 border-red-400" : "border-slate-500"
                      }`}
                    />
                    {fieldErrors.price && (
                      <p className="text-xs text-red-300 mt-1">{fieldErrors.price}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-200 mb-1.5">
                      Tipo de Inmueble <span className="text-red-400 font-bold">*</span>
                    </label>
                    <Select
                      value={formData.type}
                      onValueChange={(value) =>
                        setFormData({
                          ...formData,
                          type: value as ProductType,
                          isCommercial: value === "comercio" || value === "salon_fiestas" || formData.isCommercial,
                          category: value === "salon_fiestas" ? "renta" : formData.category,
                        })
                      }
                    >
                      <SelectTrigger className="bg-slate-600 border-slate-500 text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-slate-600 border-slate-500">
                        {PRODUCT_TYPES.map((pt) => (
                          <SelectItem key={pt.value} value={pt.value} className="text-white">
                            {pt.labelEs}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-200 mb-1.5">
                      Categoría <span className="text-red-400 font-bold">*</span>
                    </label>
                    <Select
                      value={formData.category}
                      onValueChange={(value) => {
                        setFormData({ ...formData, category: value as ProductCategory });
                      }}
                    >
                      <SelectTrigger className="bg-slate-600 border-slate-500 text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-slate-600 border-slate-500">
                        <SelectItem value="compra" className="text-white">Compra</SelectItem>
                        <SelectItem value="renta" className="text-white">Renta</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1.5">
                      Uso de Propiedad <span className="text-xs text-slate-400">(opcional)</span>
                    </label>
                    <Select
                      value={formData.isCommercial ? "commercial" : "residential"}
                      onValueChange={(value) =>
                        setFormData({
                          ...formData,
                          isCommercial: value === "commercial",
                        })
                      }
                    >
                      <SelectTrigger className="bg-slate-600 border-slate-500 text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-slate-600 border-slate-500">
                        <SelectItem value="residential" className="text-white">
                          No Comercial
                        </SelectItem>
                        <SelectItem value="commercial" className="text-white">
                          Comercial
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {(formData.type === "salon_fiestas" || formData.type === "comercio") && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-700/60 p-4 rounded-lg border border-emerald-500/30">
                    <div>
                      <label className="block text-sm font-medium text-emerald-300 mb-2">
                        Capacidad / Aforo de Personas
                      </label>
                      <Input
                        type="number"
                        placeholder="Ej. 250 personas"
                        value={formData.capacity}
                        onChange={(e) =>
                          setFormData({ ...formData, capacity: e.target.value })
                        }
                        className="bg-slate-600 border-slate-500 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-emerald-300 mb-2">
                        Modalidad de Renta
                      </label>
                      <Select
                        value={formData.rentalPeriod}
                        onValueChange={(val) =>
                          setFormData({ ...formData, rentalPeriod: val as any })
                        }
                      >
                        <SelectTrigger className="bg-slate-600 border-slate-500 text-white">
                          <SelectValue placeholder="Periodo" />
                        </SelectTrigger>
                        <SelectContent className="bg-slate-600 border-slate-500">
                          <SelectItem value="evento" className="text-white">Por Evento (Salón / Fiesta)</SelectItem>
                          <SelectItem value="dia" className="text-white">Por Día</SelectItem>
                          <SelectItem value="mensual" className="text-white">Mensual (Contrato)</SelectItem>
                          <SelectItem value="anual" className="text-white">Anual</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}

                {/* Specification fields - compact 4-column row */}
                <div className="border-t border-slate-600 pt-4">
                  <p className="text-sm font-semibold text-slate-200 mb-3">
                    Especificaciones <span className="text-xs font-normal text-slate-400">(opcional)</span>
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Recámaras
                      </label>
                      <Input
                        type="number"
                        min="0"
                        value={formData.bedrooms}
                        onChange={(e) => setFormData({ ...formData, bedrooms: e.target.value })}
                        className="bg-slate-600 border-slate-500 text-white placeholder-slate-400"
                        placeholder="Ej: 3"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Baños
                      </label>
                      <Input
                        type="number"
                        min="0"
                        step="0.5"
                        value={formData.bathrooms}
                        onChange={(e) => setFormData({ ...formData, bathrooms: e.target.value })}
                        className="bg-slate-600 border-slate-500 text-white placeholder-slate-400"
                        placeholder="Ej: 2"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Metros Cuadrados
                      </label>
                      <Input
                        type="number"
                        min="0"
                        value={formData.area}
                        onChange={(e) => setFormData({ ...formData, area: e.target.value })}
                        className="bg-slate-600 border-slate-500 text-white placeholder-slate-400"
                        placeholder="Ej: 250"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Número de Pisos
                      </label>
                      <Input
                        type="number"
                        min="0"
                        value={formData.floors}
                        onChange={(e) => setFormData({ ...formData, floors: e.target.value })}
                        className="bg-slate-600 border-slate-500 text-white placeholder-slate-400"
                        placeholder="Ej: 2"
                      />
                    </div>
                  </div>
                </div>

                {/* Location Section */}
                <div className="border-t border-slate-600 pt-4">
                  <h3 className="text-base font-semibold text-white mb-3">
                    Ubicación Detallada <span className="text-xs font-normal text-slate-400">(opcional)</span>
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-2">
                        Estado
                      </label>
                      <Input
                        value={formData.state}
                        onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                        className="bg-slate-600 border-slate-500 text-white placeholder-slate-400"
                        placeholder="Ej: Zacatecas"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-2">
                        Localidad
                      </label>
                      <Input
                        value={formData.locality}
                        onChange={(e) => setFormData({ ...formData, locality: e.target.value })}
                        className="bg-slate-600 border-slate-500 text-white placeholder-slate-400"
                        placeholder="Ej: Centro, Privada San Patricio"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-2">
                        Código Postal
                      </label>
                      <Input
                        value={formData.postalCode}
                        onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
                        className="bg-slate-600 border-slate-500 text-white placeholder-slate-400"
                        placeholder="Ej: 98000"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-2">
                        Colonia / Barrio
                      </label>
                      <Input
                        value={formData.neighborhood}
                        onChange={(e) => setFormData({ ...formData, neighborhood: e.target.value })}
                        className="bg-slate-600 border-slate-500 text-white placeholder-slate-400"
                        placeholder="Ej: Santa María, Centro Histórico"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-2">
                        Tipo de Vía
                      </label>
                      <Select
                        value={formData.streetType}
                        onValueChange={(value) =>
                          setFormData({ ...formData, streetType: value as "calle" | "privada" | "avenida" | "carretera" | "otro" })
                        }
                      >
                        <SelectTrigger className="bg-slate-600 border-slate-500 text-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-slate-600 border-slate-500">
                          <SelectItem value="calle" className="text-white">Calle</SelectItem>
                          <SelectItem value="privada" className="text-white">Privada</SelectItem>
                          <SelectItem value="avenida" className="text-white">Avenida</SelectItem>
                          <SelectItem value="carretera" className="text-white">Carretera</SelectItem>
                          <SelectItem value="otro" className="text-white">Otro</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-2">
                        Nombre de la Calle
                      </label>
                      <Input
                        value={formData.streetName}
                        onChange={(e) => setFormData({ ...formData, streetName: e.target.value })}
                        className="bg-slate-600 border-slate-500 text-white placeholder-slate-400"
                        placeholder="Ej: Hidalgo, Miguel de Cervantes"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-2">
                        Número Exterior
                      </label>
                      <Input
                        value={formData.exteriorNumber}
                        onChange={(e) => setFormData({ ...formData, exteriorNumber: e.target.value })}
                        className="bg-slate-600 border-slate-500 text-white placeholder-slate-400"
                        placeholder="Ej: 123, 456A"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-2">
                        Número Interior
                      </label>
                      <Input
                        value={formData.interiorNumber}
                        onChange={(e) => setFormData({ ...formData, interiorNumber: e.target.value })}
                        className="bg-slate-600 border-slate-500 text-white placeholder-slate-400"
                        placeholder="Ej: Depto 5, Casa B (opcional)"
                      />
                    </div>
                  </div>

                  {/* Save Address Button */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 mb-4">
                    <Button
                      onClick={handleGeocodeAddress}
                      className="w-full sm:flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      💾 Guardar Domicilio
                    </Button>
                    <p className="text-xs text-slate-400">
                      Geocodifica automáticamente la dirección
                    </p>
                  </div>

                  {/* Geocode Log Box */}
                  {geocodeLog && (
                    <Alert className={`mb-4 border-2 ${
                      geocodeLog.type === "success"
                        ? "bg-emerald-900/30 border-emerald-600"
                        : "bg-red-900/30 border-red-600"
                    }`}>
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className={geocodeLog.type === "success" ? "text-emerald-400 text-lg" : "text-red-400 text-lg"}>
                            {geocodeLog.type === "success" ? "✅" : "❌"}
                          </span>
                          <AlertDescription className={geocodeLog.type === "success" ? "text-emerald-300 font-semibold" : "text-red-300 font-semibold"}>
                            {geocodeLog.message}
                          </AlertDescription>
                        </div>
                        {geocodeLog.details && (
                          <div className={`text-xs whitespace-pre-wrap p-2 rounded bg-black/40 border-l-2 ${
                            geocodeLog.type === "success" ? "border-emerald-500 text-emerald-200" : "border-red-500 text-red-200"
                          }`}>
                            {geocodeLog.details}
                          </div>
                        )}
                        <button
                          onClick={() => setGeocodeLog(null)}
                          className="text-xs text-slate-400 hover:text-slate-300 mt-2"
                        >
                          Cerrar
                        </button>
                      </div>
                    </Alert>
                  )}

                  {/* Coordinates Section */}
                  <div className="border-t border-slate-600 pt-4">
                    <h4 className="text-sm font-semibold text-slate-300 mb-3">Coordenadas GPS</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-300 mb-2">
                          Latitud
                        </label>
                        <Input
                          type="number"
                          step="0.0001"
                          value={formData.latitude}
                          onChange={(e) => setFormData({ ...formData, latitude: e.target.value })}
                          className="bg-slate-600 border-slate-500 text-white placeholder-slate-400"
                          placeholder="Ej: 19.4326"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-300 mb-2">
                          Longitud
                        </label>
                        <Input
                          type="number"
                          step="0.0001"
                          value={formData.longitude}
                          onChange={(e) => setFormData({ ...formData, longitude: e.target.value })}
                          className="bg-slate-600 border-slate-500 text-white placeholder-slate-400"
                          placeholder="Ej: -99.1332"
                        />
                      </div>
                    </div>
                    <p className="text-xs text-slate-400 mt-2">
                      💡 Obtén las coordenadas en: https://maps.google.com (click derecho en el mapa)
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Características (separadas por coma) <span className="text-xs text-slate-400">(opcional)</span>
                  </label>
                  <Textarea
                    value={formData.features}
                    onChange={(e) => setFormData({ ...formData, features: e.target.value })}
                    className="bg-slate-600 border-slate-500 text-white placeholder-slate-400"
                    placeholder="Ej: 3 recámaras, piscina, jardín"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Action Buttons */}
            <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
              <Button
                onClick={() => navigate(PRIVATE_ROUTES.admin)}
                className="w-full sm:w-auto min-h-[44px] bg-slate-600 hover:bg-slate-500"
              >
                Cancelar
              </Button>
              {id !== "new" && isAdmin && (
                <Button
                  onClick={handleDelete}
                  className="w-full sm:w-auto min-h-[44px] bg-red-600 hover:bg-red-700"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Eliminar Propiedad
                </Button>
              )}
              <Button
                onClick={handleSave}
                disabled={saving || uploading}
                className="w-full sm:w-auto min-h-[44px] bg-emerald-600 hover:bg-emerald-700 font-semibold"
              >
                <Save className="h-4 w-4 mr-2" />
                {saving ? "Guardando..." : id === "new" ? "Crear Propiedad" : "Guardar Cambios"}
              </Button>
            </div>
          </div>

          {/* Right Column - Spacious Sticky Media Panel (Cover + Gallery) */}
          <div className="xl:col-span-5 xl:sticky xl:top-4 space-y-6">
            {/* Image Section */}
            <Card className="bg-slate-700 border-slate-600">
              <CardHeader className="pb-3">
                <CardTitle className="text-white text-lg">
                  Imagen Principal (Portada) <span className="text-xs font-normal text-slate-400">(opcional)</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {pendingMainPreview && pendingMainFile ? (
                  <div className="space-y-3 bg-slate-800/90 border border-amber-500/40 rounded-xl p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-amber-300">
                        Vista previa pendiente (se subirá al confirmar o al crear)
                      </span>
                      <span className="text-xs text-slate-300 shrink-0">
                        {formatBytes(pendingMainFile.size)}
                      </span>
                    </div>
                    <img
                      src={pendingMainPreview}
                      alt="Vista previa de portada"
                      className="w-full h-64 sm:h-72 object-contain rounded-lg border border-amber-500/40 bg-slate-950"
                    />
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        onClick={handleConfirmMainImageUpload}
                        disabled={uploading}
                        className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                      >
                        <Upload className="h-4 w-4 mr-2" />
                        {uploading ? "Optimizando y subiendo..." : "Confirmar y Subir (WebP HD)"}
                      </Button>
                      <Button
                        type="button"
                        onClick={handleCancelMainImagePreview}
                        disabled={uploading}
                        className="bg-slate-600 hover:bg-slate-500 text-white"
                      >
                        Cancelar
                      </Button>
                    </div>
                  </div>
                ) : (
                  imagePreview && (
                    <div className="relative">
                      <img
                        src={imagePreview}
                        alt="Preview"
                        className="w-full h-64 sm:h-72 object-contain rounded-lg border border-slate-500 bg-slate-900/80"
                      />
                    </div>
                  )
                )}
                <div className="flex gap-2">
                  <label className="flex-1">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleSelectMainImage}
                      disabled={uploading}
                      className="hidden"
                    />
                    <div className="flex items-center justify-center w-full h-11 bg-slate-600 border border-slate-500 rounded-lg cursor-pointer hover:bg-slate-500 transition-colors">
                      <Upload className="h-4 w-4 text-slate-200 mr-2" />
                      <span className="text-sm font-medium text-slate-200">
                        {uploading
                          ? "Subiendo..."
                          : pendingMainFile
                            ? "Elegir otra foto"
                            : imagePreview
                              ? "Cambiar Imagen Principal"
                              : "Elegir Imagen Principal"}
                      </span>
                    </div>
                  </label>
                  {formData.image && !pendingMainFile && (
                    <button
                      type="button"
                      onClick={() => {
                        setFormData({ ...formData, image: "" });
                        setImagePreview("");
                      }}
                      className="px-3 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </CardContent>
            </Card>

            <ProductMediaGallery
              productId={id}
              mediaList={mediaList}
              mainImageUrl={formData.image}
              onPendingCountChange={setPendingGalleryCount}
              onSetAsMainImage={(url) => {
                setFormData((prev) => ({ ...prev, image: url }));
                setImagePreview(url);
              }}
              onMediaAdded={(media) => setMediaList((prev) => [...prev, media])}
              onMediaRemoved={(identifier) =>
                setMediaList((prev) =>
                  prev.filter(
                    (m) => m.id !== identifier && m.path !== identifier && m.url !== identifier
                  )
                )
              }
            />

            {/* Format Guidelines */}
            <Card className="bg-slate-700 border-slate-600">
              <CardHeader className="pb-2">
                <CardTitle className="text-white text-sm">Política de Archivos Seguros</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs text-slate-300">
                <p>
                  📸 <strong>WebP HD:</strong> Original hasta <strong>20 MB</strong> (JPG, PNG, WebP) → se comprime automáticamente hasta 2048px (máx. 5 MB) sin metadatos EXIF.
                </p>
                <p className="text-slate-400">
                  🛡️ Bloquea archivos renombrados (.php, .exe, .svg, .html, .pdf) por firma binaria.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
