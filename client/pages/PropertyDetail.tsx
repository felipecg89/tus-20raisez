import { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { PropertyMap } from "@/components/PropertyMap";
import { Product } from "@shared/api";
import {
  MapPin,
  Home,
  Bath,
  MessageCircle,
  ChevronLeft,
  ChevronRight,
  Phone,
  Users,
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { useExchangeRate } from "@/hooks/useExchangeRate";
import { PropertyCard } from "@/components/properties/PropertyCard";
import {
  CALL_US_DISPLAY,
  CALL_MX_DISPLAY,
  getWhatsAppUrl,
  getCallUrl,
  buildWhatsAppContextMessage,
} from "@/config/contact";

interface PropertyMedia {
  type: "image" | "video";
  url: string;
  path: string;
}

interface LocalProperty {
  id: string;
  title: string;
  price: number;
  location: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  bedrooms: number;
  bathrooms: number;
  area: number;
  description: string;
  type: "casa" | "terreno" | "departamento" | "comercio" | "salon_fiestas";
  state: string;
  image?: string;
  capacity?: number;
  rentalPeriod?: string;
}

export default function PropertyDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { language } = useLanguage();

  const [property, setProperty] = useState<Product | LocalProperty | null>(null);
  const [relatedList, setRelatedList] = useState<LocalProperty[]>([]);
  const [media, setMedia] = useState<PropertyMedia[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const { exchangeRate } = useExchangeRate();

  useEffect(() => {
    window.scrollTo(0, 0);
    setCurrentImageIndex(0);
  }, [id]);

  useEffect(() => {
    const fetchProperty = async () => {
      try {
        setLoading(true);

        const response = await fetch(`/api/products/${id}`);
        if (!response.ok) {
          navigate("/casas");
          return;
        }
        const data = await response.json();
        setProperty(data);

        try {
          const mediaResponse = await fetch(`/api/products/${id}/media`);
          if (mediaResponse.ok) {
            const mediaJson = await mediaResponse.json();
            const rawItems = Array.isArray(mediaJson?.data)
              ? mediaJson.data
              : Array.isArray(mediaJson)
                ? mediaJson
                : [];
            setMedia(
              rawItems.map((m: any) => ({
                type: m.media_type || m.type || "image",
                url: m.media_url || m.url || "",
                path: m.storage_path || m.path || "",
              }))
            );
          } else {
            setMedia([]);
          }
        } catch {
          setMedia([]);
        }

        try {
          const relatedResp = await fetch("/api/products?limit=8");
          if (relatedResp.ok) {
            const relatedJson = await relatedResp.json();
            const items: Product[] = Array.isArray(relatedJson?.data)
              ? relatedJson.data
              : Array.isArray(relatedJson)
                ? relatedJson
                : [];
            setRelatedList(
              items
                .filter((p) => String(p.id) !== String(id))
                .slice(0, 4)
                .map((p) => ({
                  id: String(p.id),
                  title: p.name,
                  price: p.price,
                  location: p.city ? `${p.city}${p.state ? `, ${p.state}` : ""}` : p.state || "México",
                  bedrooms: p.bedrooms || 0,
                  bathrooms: p.bathrooms || 0,
                  area: p.area || 0,
                  description: p.description || "",
                  type: (p.type as LocalProperty["type"]) || "casa",
                  state: p.state || p.city || "",
                  image: p.image,
                  capacity: p.capacity,
                  rentalPeriod: p.rentalPeriod,
                }))
            );
          }
        } catch {
          setRelatedList([]);
        }
      } catch {
        navigate("/casas");
      } finally {
        setLoading(false);
      }
    };

    fetchProperty();
  }, [id, navigate]);

  const mediaArray = Array.isArray(media) ? media : [];
  const videos = mediaArray.filter((m) => m.type === "video" && m.url);

  const allImages = useMemo(() => {
    const primary = property && "image" in property ? property.image : undefined;
    const galleryUrls = mediaArray
      .filter((m) => m.type === "image" && m.url)
      .map((m) => m.url);
    const merged = [primary, ...galleryUrls].filter(Boolean) as string[];
    return Array.from(new Set(merged));
  }, [property, mediaArray]);

  if (loading) {
    return (
      <div className="flex flex-col min-h-screen bg-white">
        <Header />
        <main className="flex-1 py-20 flex items-center justify-center">
          <p className="text-lg text-foreground/70">
            {language === "es" ? "Cargando propiedad..." : "Loading property..."}
          </p>
        </main>
        <Footer />
      </div>
    );
  }

  if (!property) {
    return (
      <div className="flex flex-col min-h-screen bg-white">
        <Header />
        <main className="flex-1 py-20 flex items-center justify-center">
          <p className="text-lg text-foreground/70">
            {language === "es" ? "Propiedad no encontrada" : "Property not found"}
          </p>
        </main>
        <Footer />
      </div>
    );
  }

  const formatPrice = (price: number) => {
    if (language === "es") {
      const priceInMXN = price * exchangeRate;
      return new Intl.NumberFormat("es-MX", {
        style: "currency",
        currency: "MXN",
        maximumFractionDigits: 0,
      }).format(priceInMXN);
    }
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(price);
  };

  const getTypeLabel = (rawType?: string) => {
    const mapEs: Record<string, string> = {
      casa: "Casa",
      departamento: "Departamento",
      terreno: "Terreno",
      comercio: "Local Comercial",
      salon_fiestas: "Salón de Eventos",
    };
    const mapEn: Record<string, string> = {
      casa: "House",
      departamento: "Apartment",
      terreno: "Land",
      comercio: "Commercial Space",
      salon_fiestas: "Event Hall",
    };
    const key = rawType || "casa";
    return language === "es" ? mapEs[key] || "Inmueble" : mapEn[key] || "Property";
  };

  const getPropertyName = () => ("name" in property ? property.name : property.title);
  const getPropertyCity = () => ("city" in property ? property.city : property.location);
  const getPropertyFeatures = () => ("features" in property && Array.isArray(property.features) ? property.features : []);
  const propertyCapacity = "capacity" in property ? property.capacity : undefined;
  const propertyRentalPeriod = "rentalPeriod" in property ? property.rentalPeriod : undefined;
  const propertyCategory = "category" in property ? property.category : "compra";

  const safeIndex = allImages.length > 0 ? currentImageIndex % allImages.length : 0;
  const mainImage =
    allImages[safeIndex] ||
    (property.type === "terreno"
      ? "/images/terreno-residencial-mexico.jpg"
      : "/images/casa-mexico-fachada.jpg");

  const goToPreviousImage = () => {
    if (allImages.length <= 1) return;
    setCurrentImageIndex((prev) => (prev - 1 + allImages.length) % allImages.length);
  };

  const goToNextImage = () => {
    if (allImages.length <= 1) return;
    setCurrentImageIndex((prev) => (prev + 1) % allImages.length);
  };

  const hasCoords =
    "latitude" in property &&
    typeof property.latitude === "number" &&
    !Number.isNaN(property.latitude) &&
    "longitude" in property &&
    typeof property.longitude === "number" &&
    !Number.isNaN(property.longitude);

  return (
    <div className="flex flex-col min-h-screen bg-white">
      <Header />

      <main className="flex-1 py-6 md:py-12">
        <div className="container mx-auto px-4">
          {/* Back Button */}
          <button
            type="button"
            onClick={() => navigate(propertyCategory === "renta" ? "/rentals" : "/casas")}
            className="inline-flex items-center gap-2 text-primary hover:text-primary/80 mb-5 font-medium min-h-[44px] pr-3"
          >
            <ChevronLeft className="w-5 h-5" />
            {language === "es" ? "Volver al Catálogo" : "Back to Properties"}
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Gallery & Map Section */}
            <div className="lg:col-span-2 space-y-6">
              <div className="space-y-3">
                {/* Main Image */}
                <div className="relative w-full h-64 sm:h-96 md:h-[480px] bg-slate-100 rounded-2xl overflow-hidden flex items-center justify-center border border-slate-200">
                  <img
                    src={mainImage}
                    alt={getPropertyName()}
                    className="w-full h-full object-contain"
                  />

                  {allImages.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={goToPreviousImage}
                        aria-label={language === "es" ? "Imagen anterior" : "Previous image"}
                        className="absolute left-2.5 sm:left-4 top-1/2 -translate-y-1/2 bg-black/55 hover:bg-black/75 text-white min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full transition-colors"
                      >
                        <ChevronLeft className="w-6 h-6" />
                      </button>
                      <button
                        type="button"
                        onClick={goToNextImage}
                        aria-label={language === "es" ? "Imagen siguiente" : "Next image"}
                        className="absolute right-2.5 sm:right-4 top-1/2 -translate-y-1/2 bg-black/55 hover:bg-black/75 text-white min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full transition-colors"
                      >
                        <ChevronRight className="w-6 h-6" />
                      </button>
                      <div className="absolute top-3 left-3 bg-black/70 text-white px-3 py-1 rounded-full text-xs font-semibold">
                        {safeIndex + 1} / {allImages.length}
                      </div>
                    </>
                  )}

                  {/* Google Maps Button - Bottom Right */}
                  {hasCoords && (
                    <a
                      href={`https://www.google.com/maps/?q=${(property as Product).latitude},${(property as Product).longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="absolute bottom-3 right-3 bg-white/95 hover:bg-white text-slate-800 px-3.5 py-2 min-h-[40px] rounded-xl text-xs sm:text-sm font-semibold transition-colors shadow-lg flex items-center gap-1.5"
                    >
                      <MapPin className="w-4 h-4 text-red-500 shrink-0" />
                      <span>{language === "es" ? "Google Maps" : "Google Maps"}</span>
                    </a>
                  )}
                </div>

                {/* Thumbnails */}
                {allImages.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                    {allImages.map((imgUrl, idx) => (
                      <button
                        type="button"
                        key={imgUrl + idx}
                        onClick={() => setCurrentImageIndex(idx)}
                        className={`flex-shrink-0 w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border-2 transition-all bg-slate-100 ${
                          safeIndex === idx
                            ? "border-primary ring-2 ring-primary/20"
                            : "border-slate-200 hover:border-primary/60"
                        }`}
                      >
                        <img
                          src={imgUrl}
                          alt={`${getPropertyName()} ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}

                {/* Info Bar Below Image */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3 mb-4">
                    <div className="min-w-0">
                      <span className="inline-block text-xs font-bold text-[#1B4965] bg-[#1B4965]/10 px-2.5 py-0.5 rounded-full mb-1.5">
                        {getTypeLabel(property.type)}
                      </span>
                      <h1 className="text-xl sm:text-2xl font-bold text-foreground leading-snug">
                        {getPropertyName()}
                      </h1>
                      <div className="flex items-center gap-1.5 text-foreground/70 mt-1">
                        <MapPin className="w-4 h-4 text-primary shrink-0" />
                        <span className="text-sm">{getPropertyCity()}</span>
                      </div>
                    </div>
                    <div className="sm:text-right shrink-0">
                      <p className="text-2xl sm:text-3xl font-extrabold text-primary">
                        {formatPrice(property.price)}
                        {propertyRentalPeriod === "evento"
                          ? language === "es"
                            ? " / Evento"
                            : " / Event"
                          : ""}
                      </p>
                      <p className="text-[11px] text-slate-500 max-w-xs sm:ml-auto mt-0.5">
                        {propertyCategory === "renta"
                          ? language === "es"
                            ? "Sujeto a disponibilidad y contrato de arrendamiento."
                            : "Subject to availability and lease agreement."
                          : language === "es"
                            ? "Precio referencial; no incluye impuestos ni escrituración (NOM-247)."
                            : "Reference price; excludes closing costs & taxes (NOM-247)."}
                      </p>
                    </div>
                  </div>

                  {/* Specifications Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                    {property.area > 0 && (
                      <div className="p-2.5 bg-slate-50 rounded-xl">
                        <p className="text-xs text-foreground/60 mb-0.5">
                          {language === "es" ? "Superficie" : "Area"}
                        </p>
                        <p className="font-semibold text-foreground text-sm">
                          {property.area} m²
                        </p>
                      </div>
                    )}

                    {property.bedrooms > 0 && (
                      <div className="p-2.5 bg-slate-50 rounded-xl">
                        <p className="text-xs text-foreground/60 mb-0.5">
                          {language === "es" ? "Recámaras" : "Bedrooms"}
                        </p>
                        <p className="font-semibold text-foreground text-sm flex items-center gap-1.5">
                          <Home className="w-3.5 h-3.5 text-primary" />
                          {property.bedrooms}
                        </p>
                      </div>
                    )}

                    {property.bathrooms > 0 && (
                      <div className="p-2.5 bg-slate-50 rounded-xl">
                        <p className="text-xs text-foreground/60 mb-0.5">
                          {language === "es" ? "Baños" : "Bathrooms"}
                        </p>
                        <p className="font-semibold text-foreground text-sm flex items-center gap-1.5">
                          <Bath className="w-3.5 h-3.5 text-primary" />
                          {property.bathrooms}
                        </p>
                      </div>
                    )}

                    {propertyCapacity && propertyCapacity > 0 && (
                      <div className="p-2.5 bg-slate-50 rounded-xl">
                        <p className="text-xs text-foreground/60 mb-0.5">
                          {language === "es" ? "Capacidad" : "Capacity"}
                        </p>
                        <p className="font-semibold text-foreground text-sm flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-primary" />
                          {propertyCapacity} pers.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Videos Section */}
              {videos.length > 0 && (
                <div>
                  <h3 className="text-xl font-bold text-foreground mb-3">
                    {language === "es" ? "Videos del Inmueble" : "Property Videos"}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {videos.map((video, idx) => (
                      <div
                        key={idx}
                        className="relative w-full aspect-video bg-slate-900 rounded-xl overflow-hidden"
                      >
                        <video
                          src={video.url}
                          controls
                          className="w-full h-full object-contain"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Interactive Map Section */}
              {hasCoords && (
                <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
                  <PropertyMap
                    address={"address" in property ? property.address : undefined}
                    latitude={(property as Product).latitude}
                    longitude={(property as Product).longitude}
                    title={getPropertyName()}
                    city={getPropertyCity()}
                  />
                </div>
              )}
            </div>

            {/* Property Info Sidebar */}
            <div className="lg:col-span-1 space-y-6">
              {/* Description */}
              <div className="bg-slate-50/70 border border-slate-200 rounded-2xl p-4 sm:p-5">
                <h3 className="font-semibold text-foreground mb-2">
                  {language === "es" ? "Descripción" : "Description"}
                </h3>
                <p className="text-foreground/80 text-sm sm:text-base leading-relaxed whitespace-pre-line">
                  {property.description}
                </p>
              </div>

              {/* Specifications */}
              <div>
                <h3 className="font-semibold text-foreground mb-3">
                  {language === "es" ? "Ficha Técnica" : "Specifications"}
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-slate-50 rounded-xl">
                    <p className="text-xs text-foreground/60 mb-1">
                      {language === "es" ? "Tipo" : "Type"}
                    </p>
                    <p className="font-semibold text-foreground text-sm">
                      {getTypeLabel(property.type)}
                    </p>
                  </div>

                  {property.area > 0 && (
                    <div className="p-3 bg-slate-50 rounded-xl">
                      <p className="text-xs text-foreground/60 mb-1">
                        {language === "es" ? "Área" : "Area"}
                      </p>
                      <p className="font-semibold text-foreground text-sm">
                        {property.area} m²
                      </p>
                    </div>
                  )}

                  {property.state && (
                    <div className="p-3 bg-slate-50 rounded-xl col-span-2">
                      <p className="text-xs text-foreground/60 mb-1">
                        {language === "es" ? "Estado / Ubicación" : "State / Location"}
                      </p>
                      <p className="font-semibold text-foreground text-sm">
                        {property.state}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Features */}
              {getPropertyFeatures().length > 0 && (
                <div>
                  <h3 className="font-semibold text-foreground mb-3">
                    {language === "es" ? "Características" : "Features"}
                  </h3>
                  <div className="space-y-2">
                    {getPropertyFeatures().map((feature, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 text-sm text-foreground/80"
                      >
                        <div className="w-2 h-2 bg-primary rounded-full shrink-0" />
                        <span>{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Contact Buttons */}
              <div className="space-y-3 pt-2">
                <a
                  href={getWhatsAppUrl(
                    buildWhatsAppContextMessage({
                      title: getPropertyName(),
                      city: getPropertyCity(),
                      price: formatPrice(property.price),
                    })
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full bg-[#25D366] hover:bg-[#20ba59] text-white py-3.5 px-4 min-h-[48px] rounded-xl font-bold hover:shadow-lg transition-all flex items-center justify-center gap-2 text-sm sm:text-base shadow-sm"
                >
                  <MessageCircle className="w-5 h-5 fill-white shrink-0" />
                  <span>
                    {language === "es"
                      ? "Contactar por WhatsApp Business"
                      : "Chat on WhatsApp Business"}
                  </span>
                </a>

                {/* Toll-Free Calls to Zadarma */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <p className="text-xs font-bold text-slate-700 uppercase tracking-wider text-center">
                    {language === "es" ? "📞 O llámanos 100% gratis:" : "📞 Or Call Toll-Free:"}
                  </p>
                  <a
                    href={getCallUrl("us")}
                    className="w-full bg-[#1B4965] hover:bg-[#13374E] text-white py-2.5 px-3 min-h-[46px] rounded-xl font-bold flex items-center justify-between gap-2 text-xs sm:text-sm shadow-sm transition-all"
                  >
                    <span className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>🇺🇸 {CALL_US_DISPLAY}</span>
                    </span>
                    <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded text-white font-mono whitespace-nowrap">
                      {language === "es" ? "USA Sin Costo" : "US Toll-Free"}
                    </span>
                  </a>
                  <a
                    href={getCallUrl("mx")}
                    className="w-full bg-slate-100 hover:bg-slate-200 text-[#1B4965] py-2.5 px-3 min-h-[46px] rounded-xl font-bold flex items-center justify-between gap-2 text-xs sm:text-sm transition-all"
                  >
                    <span className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>🇲🇽 {CALL_MX_DISPLAY}</span>
                    </span>
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-mono whitespace-nowrap">
                      {language === "es" ? "Lada 800 México" : "MX Toll-Free"}
                    </span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Related Products Section */}
        {relatedList.length > 0 && (
          <section className="py-12 md:py-20 bg-slate-50 mt-12 border-t border-slate-200">
            <div className="container mx-auto px-4">
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-foreground mb-2">
                {language === "es" ? "También te puede interesar" : "You might also like"}
              </h2>
              <p className="text-foreground/60 mb-8 text-sm sm:text-base">
                {language === "es"
                  ? "Propiedades similares disponibles en nuestro catálogo"
                  : "Similar verified properties in our catalog"}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 md:gap-6">
                {relatedList.map((prop) => (
                  <PropertyCard
                    key={prop.id}
                    id={prop.id}
                    title={prop.title}
                    price={prop.price}
                    location={prop.location}
                    bedrooms={prop.bedrooms}
                    bathrooms={prop.bathrooms}
                    area={prop.area}
                    description={prop.description}
                    image={prop.image || ""}
                    type={prop.type}
                    capacity={prop.capacity}
                    rentalPeriod={prop.rentalPeriod}
                  />
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
