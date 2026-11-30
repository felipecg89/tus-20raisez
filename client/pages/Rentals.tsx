import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { PropertyCard } from "@/components/properties/PropertyCard";
import { useLanguage } from "@/contexts/LanguageContext";
import { Sliders } from "lucide-react";
import { Product } from "@shared/api";
import { useExchangeRate } from "@/hooks/useExchangeRate";

interface RentalProperty {
  id: string;
  title: string;
  price: number;
  location: string;
  bedrooms: number;
  bathrooms: number;
  area: number;
  description: string;
  type: "casa" | "terreno" | "departamento" | "comercio" | "salon_fiestas";
  state: string;
  category?: string;
  isCommercial?: boolean;
  rentalPrice?: number;
  rentalPeriod?: string;
  capacity?: number;
  image?: string;
}

export default function Rentals() {
  const { language } = useLanguage();
  const { exchangeRate } = useExchangeRate();
  const [searchParams] = useSearchParams();

  const [rentalProperties, setRentalProperties] = useState<RentalProperty[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<"all" | string>(searchParams.get("type") || "all");
  const [filterState, setFilterState] = useState(searchParams.get("state") || "all");
  const [filterCommercial, setFilterCommercial] = useState<"all" | "commercial" | "residential">("all");
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 5000]);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    const typeParam = searchParams.get("type");
    if (typeParam) setFilterType(typeParam);
    const stateParam = searchParams.get("state");
    if (stateParam) setFilterState(stateParam);
  }, [searchParams]);

  useEffect(() => {
    const fetchRentals = async () => {
      try {
        setLoading(true);
        const response = await fetch("/api/products?category=renta&limit=50");
        const contentType = response.headers.get("content-type") || "";
        if (response.ok && contentType.includes("application/json")) {
          const result = await response.json();
          const list: Product[] = Array.isArray(result?.data)
            ? result.data
            : Array.isArray(result)
              ? result
              : [];
          setRentalProperties(
            list.map((p) => ({
              id: String(p.id),
              title: p.name,
              price: Number(p.price || 0),
              rentalPrice: Number(p.price || 0),
              rentalPeriod: p.rentalPeriod || "mensual",
              capacity: p.capacity,
              location: p.city ? `${p.city}${p.state ? `, ${p.state}` : ""}` : p.state || "México",
              bedrooms: p.bedrooms || 0,
              bathrooms: p.bathrooms || 0,
              area: p.area || 0,
              description: p.description || "",
              type: (p.type as RentalProperty["type"]) || "casa",
              state: p.state || p.city || "",
              category: p.category,
              isCommercial: p.isCommercial,
              image: p.image,
            }))
          );
        } else {
          setRentalProperties([]);
        }
      } catch {
        setRentalProperties([]);
      } finally {
        setLoading(false);
      }
    };
    fetchRentals();
  }, []);

  const states = ["all", ...new Set(rentalProperties.map((p) => p.state).filter(Boolean))];

  const filteredProperties = rentalProperties.filter((property) => {
    const typeMatch = filterType === "all" || property.type === filterType;
    const stateMatch = filterState === "all" || property.state === filterState;
    const priceMatch =
      property.price >= priceRange[0] &&
      (priceRange[1] >= 5000 ? true : property.price <= priceRange[1]);
    const commercialMatch =
      filterCommercial === "all" ||
      (filterCommercial === "commercial" ? property.isCommercial : !property.isCommercial);
    return typeMatch && stateMatch && priceMatch && commercialMatch;
  });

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

  const resetFilters = () => {
    setFilterType("all");
    setFilterState("all");
    setFilterCommercial("all");
    setPriceRange([0, 5000]);
  };

  return (
    <div className="flex flex-col min-h-screen bg-white">
      <Header />

      {/* Hero Section */}
      <section className="bg-gradient-to-br from-purple-50 to-blue-50 py-10 md:py-16 border-b border-[#DFE5EA]">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl">
            <h1 className="text-2xl sm:text-3xl md:text-5xl font-bold text-foreground mb-3 sm:mb-4">
              {language === "es"
                ? "Inmuebles en Renta y Salones de Eventos"
                : "Properties for Rent & Event Halls"}
            </h1>
            <p className="text-sm sm:text-base md:text-lg text-foreground/70">
              {language === "es"
                ? "Casas, locales comerciales y salones verificados en México listos para arrendar o reservar desde Estados Unidos."
                : "Verified homes, commercial spaces, and event halls in Mexico ready to lease or reserve from the United States."}
            </p>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 py-8 md:py-16">
        <div className="container mx-auto px-4">
          {/* Filters Button - Mobile Only (placed BEFORE filter panel so it opens downward) */}
          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            className="lg:hidden w-full mb-4 flex items-center justify-center gap-2 bg-primary text-white py-3 px-4 min-h-[46px] rounded-xl font-semibold shadow-sm hover:bg-primary/90 transition-all"
          >
            <Sliders className="w-4 h-4" />
            <span>
              {showFilters
                ? language === "es"
                  ? "Ocultar filtros"
                  : "Hide filters"
                : language === "es"
                  ? "Mostrar filtros"
                  : "Show filters"}
            </span>
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            {/* Sidebar Filters */}
            <div className="lg:col-span-1">
              <div
                className={`${
                  showFilters ? "block" : "hidden"
                } lg:block bg-muted rounded-2xl p-5 sm:p-6 space-y-6 border border-border`}
              >
                <div>
                  <h3 className="font-bold text-foreground mb-4">
                    {language === "es" ? "Filtrar por" : "Filter by"}
                  </h3>

                  {/* Type Filter */}
                  <div className="space-y-2.5 mb-6">
                    <label className="text-sm font-semibold text-foreground block">
                      {language === "es" ? "Tipo de Inmueble" : "Property Type"}
                    </label>
                    <div className="space-y-1">
                      {[
                        { value: "all", label: language === "es" ? "Todos" : "All" },
                        { value: "casa", label: language === "es" ? "Casas" : "Houses" },
                        {
                          value: "departamento",
                          label: language === "es" ? "Departamentos" : "Apartments",
                        },
                        { value: "terreno", label: language === "es" ? "Terrenos" : "Land" },
                        {
                          value: "comercio",
                          label: language === "es" ? "Comercios / Locales" : "Commercial",
                        },
                        {
                          value: "salon_fiestas",
                          label: language === "es" ? "Salones de Eventos" : "Event Halls",
                        },
                      ].map((type) => (
                        <label
                          key={type.value}
                          className="flex items-center gap-2.5 py-1.5 min-h-[38px] cursor-pointer"
                        >
                          <input
                            type="radio"
                            name="type"
                            value={type.value}
                            checked={filterType === type.value}
                            onChange={(e) => setFilterType(e.target.value)}
                            className="w-4 h-4 shrink-0"
                          />
                          <span className="text-sm text-foreground/80">{type.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* State Filter */}
                  <div className="mb-6">
                    <label className="text-sm font-semibold text-foreground block mb-2">
                      {language === "es" ? "Estado" : "State"}
                    </label>
                    <select
                      value={filterState}
                      onChange={(e) => setFilterState(e.target.value)}
                      className="w-full border border-border bg-white rounded-xl px-3 py-2.5 text-base md:text-sm min-h-[44px]"
                    >
                      {states.map((state) => (
                        <option key={state} value={state}>
                          {state === "all"
                            ? language === "es"
                              ? "Todos"
                              : "All"
                            : state}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Price Filter */}
                  <div className="space-y-4">
                    <label className="text-sm font-semibold text-foreground block">
                      {language === "es" ? "Rango de Renta" : "Rental Range"}
                    </label>
                    <div>
                      <label className="text-xs text-foreground/70 block mb-1">
                        {language === "es" ? "Mínimo" : "Min"}: {formatPrice(priceRange[0])}
                      </label>
                      <input
                        type="range"
                        min="0"
                        max="5000"
                        step="100"
                        value={priceRange[0]}
                        onChange={(e) => {
                          const nextMin = Number(e.target.value);
                          setPriceRange([nextMin, Math.max(nextMin, priceRange[1])]);
                        }}
                        className="w-full h-6"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-foreground/70 block mb-1">
                        {language === "es" ? "Máximo" : "Max"}:{" "}
                        {priceRange[1] >= 5000 ? `${formatPrice(priceRange[1])}+` : formatPrice(priceRange[1])}
                      </label>
                      <input
                        type="range"
                        min="0"
                        max="5000"
                        step="100"
                        value={priceRange[1]}
                        onChange={(e) => {
                          const nextMax = Number(e.target.value);
                          setPriceRange([Math.min(priceRange[0], nextMax), nextMax]);
                        }}
                        className="w-full h-6"
                      />
                    </div>
                  </div>
                </div>

                {/* Commercial Filter */}
                <div>
                  <h4 className="font-semibold text-foreground text-sm mb-2">
                    {language === "es" ? "Uso del Inmueble" : "Property Use"}
                  </h4>
                  <div className="space-y-1">
                    {[
                      { value: "all", label: language === "es" ? "Todos" : "All" },
                      {
                        value: "residential",
                        label: language === "es" ? "Habitacional" : "Residential",
                      },
                      {
                        value: "commercial",
                        label: language === "es" ? "Comercial / Eventos" : "Commercial / Events",
                      },
                    ].map((opt) => (
                      <label
                        key={opt.value}
                        className="flex items-center gap-2.5 py-1.5 min-h-[38px] cursor-pointer"
                      >
                        <input
                          type="radio"
                          name="commercial"
                          checked={filterCommercial === opt.value}
                          onChange={() => setFilterCommercial(opt.value as any)}
                          className="w-4 h-4 shrink-0"
                        />
                        <span className="text-sm text-foreground/80">{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Reset Filters */}
                <button
                  type="button"
                  onClick={resetFilters}
                  className="w-full border-2 border-primary text-primary py-2.5 min-h-[44px] rounded-xl font-semibold hover:bg-primary/5 transition-colors text-sm"
                >
                  {language === "es" ? "Limpiar filtros" : "Clear filters"}
                </button>
              </div>
            </div>

            {/* Properties Grid */}
            <div className="lg:col-span-3">
              <div className="mb-6 flex items-center justify-between">
                <h2 className="text-xl sm:text-2xl font-bold text-foreground">
                  {language === "es"
                    ? `${filteredProperties.length} ${filteredProperties.length === 1 ? "Propiedad en renta" : "Propiedades en renta"}`
                    : `${filteredProperties.length} ${filteredProperties.length === 1 ? "Rental Property" : "Rental Properties"}`}
                </h2>
              </div>

              {loading ? (
                <div className="text-center py-20">
                  <p className="text-lg text-foreground/70">
                    {language === "es" ? "Cargando opciones de renta..." : "Loading rental properties..."}
                  </p>
                </div>
              ) : filteredProperties.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
                  {filteredProperties.map((property) => (
                    <PropertyCard
                      key={property.id}
                      id={property.id}
                      title={property.title}
                      price={property.price}
                      location={property.location}
                      bedrooms={property.bedrooms}
                      bathrooms={property.bathrooms}
                      area={property.area}
                      description={property.description}
                      image={property.image || ""}
                      type={property.type}
                      capacity={property.capacity}
                      rentalPeriod={property.rentalPeriod}
                    />
                  ))}
                </div>
              ) : (
                <div className="text-center py-16 bg-slate-50 rounded-2xl border border-border p-6">
                  <p className="text-lg text-foreground/80 font-semibold mb-2">
                    {rentalProperties.length === 0
                      ? language === "es"
                        ? "Catálogo de rentas en actualización"
                        : "Rental catalog currently updating"
                      : language === "es"
                        ? "No hay propiedades que coincidan con tus filtros"
                        : "No properties match your filters"}
                  </p>
                  {rentalProperties.length > 0 && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="text-primary font-semibold hover:underline py-2 min-h-[44px]"
                    >
                      {language === "es"
                        ? "Ver todas las propiedades"
                        : "View all properties"}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
