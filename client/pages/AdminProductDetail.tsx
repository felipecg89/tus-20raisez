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
    if (!formData.name || !formData.description || !formData.price || !formData.city) {
      toast.error("Por favor completa todos los campos");
      return;
    }

    try {
      setSaving(true);
      // Build full address from components
      const fullAddress = [
        formData.streetType.charAt(0).toUpperCase() + formData.streetType.slice(1),
        formData.streetName,
        formData.exteriorNumber && `#${formData.exteriorNumber}`,
        formData.interiorNumber && `Int. ${formData.interiorNumber}`,
        formData.locality,
        formData.city,
        formData.state
      ].filter(Boolean).join(", ");

      const payload = {
        name: formData.name,
        description: formData.description,
        price: parseFloat(formData.price),
        city: formData.city,
        state: formData.state,
        postalCode: formData.postalCode,
        neighborhood: formData.neighborhood,
        address: fullAddress,
        streetType: formData.streetType,
        streetName: formData.streetName,
        exteriorNumber: formData.exteriorNumber,
        interiorNumber: formData.interiorNumber,
        locality: formData.locality,
        latitude: formData.latitude ? parseFloat(formData.latitude) : undefined,
        longitude: formData.longitude ? parseFloat(formData.longitude) : undefined,
        type: formData.type,
        category: formData.category,
        capacity: formData.capacity ? parseInt(formData.capacity) : undefined,
        rentalPeriod: formData.rentalPeriod,
        image: formData.image,
        features: formData.features
          .split(",")
          .map((f) => f.trim())
          .filter((f) => f),
        bedrooms: formData.bedrooms ? parseInt(formData.bedrooms, 10) : 0,
        bathrooms: formData.bathrooms ? parseFloat(formData.bathrooms) : 0,
        area: formData.area ? parseFloat(formData.area) : 0,
        floors: formData.floors ? parseInt(formData.floors, 10) : 0,
        isCommercial: formData.isCommercial,
      };

      const method = id === "new" ? "POST" : "PUT";
      const url = id === "new" ? "/api/products" : `/api/products/${id}`;

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) throw new Error(id === "new" ? "Error creating product" : "Error updating product");

      const savedProduct = await response.json().catch(() => null);
      if (id === "new" && savedProduct?.id && mediaList.length > 0) {
        await bulkAddProductMediaToAPI(String(savedProduct.id), mediaList).catch(() => {
          toast.warning("Producto creado, pero revisa la galería de fotos.");
        });
      }

      toast.success(id === "new" ? "Producto creado correctamente" : "Producto actualizado correctamente");
      navigate(PRIVATE_ROUTES.admin, { state: { tab: "products" } });
    } catch (error) {
      console.error("Error:", error);
      toast.error("Error al guardar el producto");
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
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 p-3 sm:p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-4 sm:mb-6">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <Button
              onClick={() => navigate(PRIVATE_ROUTES.admin)}
              variant="outline"
              className="text-white border-slate-600 hover:bg-slate-700 shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="text-lg sm:text-2xl md:text-3xl font-bold text-white leading-snug">
              {id === "new" ? "Crear Nuevo Producto" : product?.name}
            </h1>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Form */}
          <div className="lg:col-span-2 space-y-6">
            {/* Basic Information */}
            <Card className="bg-slate-700 border-slate-600">
              <CardHeader>
                <CardTitle className="text-white">Información Básica</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Nombre del Producto
                  </label>
                  <Input
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="bg-slate-600 border-slate-500 text-white placeholder-slate-400"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Descripción
                  </label>
                  <Textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="bg-slate-600 border-slate-500 text-white placeholder-slate-400 min-h-24"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Ciudad
                    </label>
                    <Input
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      className="bg-slate-600 border-slate-500 text-white placeholder-slate-400"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Precio (USD)
                    </label>
                    <Input
                      type="number"
                      value={formData.price}
                      onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                      className="bg-slate-600 border-slate-500 text-white placeholder-slate-400"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Tipo de Inmueble / Espacio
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
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Categoría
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

                {/* Specification fields - always visible */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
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
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Baños
                    </label>
                    <Input
                      type="number"
                      min="0"
                      value={formData.bathrooms}
                      onChange={(e) => setFormData({ ...formData, bathrooms: e.target.value })}
                      className="bg-slate-600 border-slate-500 text-white placeholder-slate-400"
                      placeholder="Ej: 2"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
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
                    <label className="block text-sm font-medium text-slate-300 mb-2">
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

                {/* Property Type (Commercial/Residential) */}
                <div className="grid grid-cols-1 gap-4 mb-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Tipo de Propiedad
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

                {/* Location Section */}
                <div className="border-t border-slate-600 pt-4">
                  <h3 className="text-lg font-semibold text-white mb-4">Ubicación Detallada</h3>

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
                    Características (separadas por coma)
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

            {/* Image Section */}
            <Card className="bg-slate-700 border-slate-600">
              <CardHeader>
                <CardTitle className="text-white">Imagen Principal (Portada)</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {pendingMainPreview && pendingMainFile ? (
                  <div className="space-y-3 bg-slate-800/90 border border-amber-500/40 rounded-xl p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-amber-300">
                        Vista previa pendiente de subir
                      </span>
                      <span className="text-xs text-slate-300">
                        {pendingMainFile.name} ({formatBytes(pendingMainFile.size)})
                      </span>
                    </div>
                    <img
                      src={pendingMainPreview}
                      alt="Vista previa de portada"
                      className="w-full h-56 object-contain rounded-lg border border-amber-500/40 bg-slate-900"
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
                        className="w-full h-52 object-contain rounded-lg border border-slate-500 bg-slate-800/60"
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
                    <div className="flex items-center justify-center w-full h-10 bg-slate-600 border border-slate-500 rounded cursor-pointer hover:bg-slate-500 transition-colors">
                      <Upload className="h-4 w-4 text-slate-300 mr-2" />
                      <span className="text-sm text-slate-300">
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
                      className="px-3 bg-red-600 hover:bg-red-700 text-white rounded transition-colors"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <Alert className="bg-blue-900/20 border-blue-500/30">
                  <AlertDescription className="text-blue-200 text-sm">
                    📸 <strong>Calidad + Ahorro:</strong> Acepta fotos originales de hasta <strong>20 MB</strong> (JPG, PNG, WebP). Se optimizan automáticamente a <strong>WebP HD (hasta 2048px, máx. 5 MB)</strong> y se bloquean archivos disfrazados por firma binaria.
                  </AlertDescription>
                </Alert>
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
                  Eliminar Producto
                </Button>
              )}
              <Button
                onClick={handleSave}
                disabled={saving}
                className="w-full sm:w-auto min-h-[44px] bg-emerald-600 hover:bg-emerald-700"
              >
                <Save className="h-4 w-4 mr-2" />
                {saving ? "Guardando..." : id === "new" ? "Crear Producto" : "Guardar Cambios"}
              </Button>
            </div>
          </div>

          {/* Right Column - Media Gallery */}
          <div>
            <ProductMediaGallery
              productId={id}
              mediaList={mediaList}
              mainImageUrl={formData.image}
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
            <Card className="bg-slate-700 border-slate-600 mt-6">
              <CardHeader>
                <CardTitle className="text-white text-sm">Política de Archivos Seguros</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-xs font-semibold text-slate-300 mb-1">📸 Fotografías WebP HD</p>
                  <p className="text-xs text-slate-400">
                    JPG, PNG y WebP verificados por firma binaria (Magic Bytes)
                  </p>
                  <p className="text-xs text-slate-500">
                    Original hasta 20 MB • Optimización automática a WebP HD (2048px, máx. 5 MB) sin metadatos EXIF
                  </p>
                </div>

                <div className="border-t border-slate-600 pt-3">
                  <p className="text-xs font-semibold text-slate-300 mb-1">🛡️ Protección anti-archivos raros</p>
                  <ul className="text-xs text-slate-400 space-y-1 list-disc list-inside">
                    <li>Bloquea archivos renombrados (.php, .exe, .svg, .html, .pdf)</li>
                    <li>Re-codifica cada foto para eliminar GPS/EXIF y código oculto</li>
                    <li>Previsualiza y marca qué fotos subir antes de mandarlas por lote</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
