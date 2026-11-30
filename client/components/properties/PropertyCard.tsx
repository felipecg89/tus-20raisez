import { MapPin, Home, Bath, Maximize2, MessageCircle, Eye, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import { translations } from "@/translations";
import { useExchangeRate } from "@/hooks/useExchangeRate";
import { getWhatsAppUrl, buildWhatsAppContextMessage } from "@/config/contact";

interface PropertyCardProps {
  id: string;
  title: string;
  price: number;
  location: string;
  bedrooms: number;
  bathrooms: number;
  area: number;
  description: string;
  image?: string;
  type: string;
  category?: string;
  capacity?: number;
  rentalPeriod?: string;
}

export const PropertyCard = ({
  id,
  title,
  price,
  location,
  bedrooms,
  bathrooms,
  area,
  description,
  image,
  type,
  category,
  capacity,
  rentalPeriod,
}: PropertyCardProps) => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const t = translations[language];
  const { exchangeRate } = useExchangeRate();

  const formatPrice = (price: number) => {
    if (language === "es") {
      // Show in MXN for Spanish
      const priceInMXN = price * exchangeRate;
      return new Intl.NumberFormat("es-MX", {
        style: "currency",
        currency: "MXN",
        maximumFractionDigits: 0,
      }).format(priceInMXN);
    } else {
      // Show in USD for English
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      }).format(price);
    }
  };

  const handleViewDetails = () => {
    navigate(`/casas/${id}`);
  };

  const fallbackImage =
    type === "terreno"
      ? "/images/terreno-residencial-mexico.jpg"
      : "/images/casa-mexico-fachada.jpg";

  const priceSuffix =
    rentalPeriod === "evento"
      ? language === "es"
        ? "/ Evento"
        : "/ Event"
      : category === "renta" && rentalPeriod === "mensual"
        ? language === "es"
          ? "/ mes"
          : "/ mo"
        : category === "renta" && rentalPeriod === "dia"
          ? language === "es"
            ? "/ día"
            : "/ day"
          : "";

  return (
    <div className="bg-white border border-border shadow-md hover:shadow-lg transition-all duration-300 overflow-hidden group rounded-2xl">
      {/* Image - Full Width on Mobile */}
      <div className="relative h-52 sm:h-56 md:h-64 overflow-hidden bg-slate-100 flex items-center justify-center">
        <img
          src={image || fallbackImage}
          onError={(e) => {
            const img = e.currentTarget;
            if (!img.dataset.fallbackApplied) {
              img.dataset.fallbackApplied = "1";
              img.src = fallbackImage;
            }
          }}
          alt={title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />
        {/* Badges (separated top-left vs bottom-right to prevent collision at 320px) */}
        <div className="absolute top-3 left-3 flex gap-1.5 flex-wrap max-w-[70%]">
          {type === "salon_fiestas" && (
            <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-md shadow truncate">
              {language === "es" ? "Salón de Fiestas" : "Event Hall"}
            </span>
          )}
          {type === "comercio" && (
            <span className="bg-blue-600 text-white text-xs font-bold px-2.5 py-1 rounded-md shadow truncate">
              {language === "es" ? "Comercial" : "Commercial"}
            </span>
          )}
        </div>
        <div className="absolute bottom-3 right-3 bg-[#1B4965]/95 backdrop-blur-xs text-white px-2.5 py-1 md:px-3.5 md:py-1.5 rounded-lg font-bold text-xs sm:text-sm md:text-base shadow-md max-w-[calc(100%-1.5rem)] truncate">
          {formatPrice(price)} {priceSuffix}
        </div>
      </div>

      {/* Content */}
      <div className="p-4 md:p-6">
        {/* Title - Prominent on Mobile */}
        <h3 className="text-base md:text-xl font-bold text-[#101B24] mb-1.5 md:mb-3 line-clamp-2">
          {title}
        </h3>

        {/* Location */}
        <div className="flex items-center gap-1.5 text-[#465664] mb-3 md:mb-4">
          <MapPin className="w-3.5 h-3.5 text-[#1B4965] flex-shrink-0" />
          <span className="text-xs md:text-sm font-medium line-clamp-1">{location}</span>
        </div>

        {/* Compact Mobile Specs */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 pb-3 mb-3 border-b border-slate-100 md:hidden">
          {bedrooms > 0 && (
            <span className="inline-flex items-center gap-1 font-medium">
              <Home className="w-3.5 h-3.5 text-[#1B4965]" /> {bedrooms}
            </span>
          )}
          {bathrooms > 0 && (
            <span className="inline-flex items-center gap-1 font-medium">
              <Bath className="w-3.5 h-3.5 text-[#1B4965]" /> {bathrooms}
            </span>
          )}
          {area > 0 && (
            <span className="inline-flex items-center gap-1 font-medium">
              <Maximize2 className="w-3.5 h-3.5 text-[#1B4965]" /> {area} m²
            </span>
          )}
          {capacity && capacity > 0 && (
            <span className="inline-flex items-center gap-1 font-medium">
              <Users className="w-3.5 h-3.5 text-[#1B4965]" /> {capacity} pers.
            </span>
          )}
        </div>

        {/* Description - Hidden on Mobile */}
        <p className="hidden md:block text-[#465664] text-sm mb-4 line-clamp-2">
          {description}
        </p>

        {/* Features - Always Show */}
        <div className="hidden md:grid grid-cols-3 gap-3 py-3 md:py-4 border-y border-slate-100 mb-4">
          {type === "salon_fiestas" || (type === "comercio" && capacity) ? (
            <div className="text-center col-span-2">
              <div className="flex items-center justify-center gap-1 text-[#1B4965] mb-1">
                <Users className="w-4 h-4" />
                <span className="font-bold text-sm">{capacity || "80-300"} pers.</span>
              </div>
              <span className="text-xs text-foreground/60">
                {language === "es" ? "Aforo / Capacidad" : "Capacity"}
              </span>
            </div>
          ) : (
            <>
              <div className="text-center">
                <div className="flex items-center justify-center gap-1 text-[#1B4965] mb-1">
                  <Home className="w-4 h-4" />
                  <span className="font-bold text-sm">{bedrooms}</span>
                </div>
                <span className="text-xs text-foreground/60">
                  {language === "es" ? "Recámaras" : "Beds"}
                </span>
              </div>
              <div className="text-center">
                <div className="flex items-center justify-center gap-1 text-[#1B4965] mb-1">
                  <Bath className="w-4 h-4" />
                  <span className="font-bold text-sm">{bathrooms}</span>
                </div>
                <span className="text-xs text-foreground/60">
                  {language === "es" ? "Baños" : "Baths"}
                </span>
              </div>
            </>
          )}
          <div className="text-center">
            <div className="flex items-center justify-center gap-1 text-[#1B4965] mb-1">
              <Maximize2 className="w-4 h-4" />
              <span className="font-bold text-sm">{area}</span>
            </div>
            <span className="text-xs text-foreground/60">m²</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col md:grid md:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleViewDetails}
            className="bg-[#1B4965] hover:bg-[#13374E] text-white py-2.5 min-h-[44px] rounded-xl font-semibold hover:shadow-md transition-all flex items-center justify-center gap-2 text-xs md:text-sm"
          >
            <Eye className="w-4 h-4" />
            {language === "es" ? "Ver propiedad" : "View property"}
          </button>
          <a
            href={getWhatsAppUrl(
              buildWhatsAppContextMessage({
                title,
                city: location,
                price: formatPrice(price),
              })
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:flex border border-emerald-600 text-emerald-700 hover:bg-emerald-50 py-2.5 min-h-[44px] rounded-xl font-semibold transition-all items-center justify-center gap-2 text-sm"
            title={language === "es" ? "Consultar por WhatsApp Business" : "Ask on WhatsApp Business"}
          >
            <MessageCircle className="w-4 h-4 text-emerald-600" />
            <span>WhatsApp</span>
          </a>
        </div>
      </div>
    </div>
  );
};
