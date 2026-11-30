import { useEffect, useRef } from "react";
import { MapPin } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

declare global {
  interface Window {
    L?: any;
  }
}

interface PropertyMapProps {
  address?: string;
  latitude?: number;
  longitude?: number;
  title: string;
  city: string;
}

const escapeHtml = (str: string) =>
  str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export const PropertyMap = ({
  address,
  latitude,
  longitude,
  title,
  city,
}: PropertyMapProps) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const { language } = useLanguage();
  const mapRef = useRef<any>(null);

  useEffect(() => {
    // Dynamically load Leaflet library
    if (!mapContainer.current) return;

    // Load Leaflet CSS and JS (deduplicated)
    if (!window.L) {
      if (!document.getElementById("leaflet-css")) {
        const link = document.createElement("link");
        link.id = "leaflet-css";
        link.rel = "stylesheet";
        link.crossOrigin = "anonymous";
        link.href =
          "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css";
        document.head.appendChild(link);
      }

      let script = document.getElementById("leaflet-js") as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement("script");
        script.id = "leaflet-js";
        script.src =
          "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js";
        script.crossOrigin = "anonymous";
        script.async = true;
        document.head.appendChild(script);
      }
      script.addEventListener("load", initializeMap);
      return () => {
        script?.removeEventListener("load", initializeMap);
        if (mapRef.current) {
          mapRef.current.remove();
          mapRef.current = null;
        }
      };
    } else {
      initializeMap();
    }

    function initializeMap() {
      if (!mapContainer.current || mapRef.current) return;

      const L = window.L;

      // Default coordinates for Mexico City if no coordinates provided
      const lat = latitude || 19.4326;
      const lng = longitude || -99.1332;

      // Initialize map
      mapRef.current = L.map(mapContainer.current).setView([lat, lng], 15);

      // Add OpenStreetMap tiles
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(mapRef.current);

      // Add marker with popup
      const marker = L.marker([lat, lng], {
        title: title,
      }).addTo(mapRef.current);

      const popupContent = `
        <div style="font-weight: bold; margin-bottom: 4px;">${escapeHtml(title)}</div>
        <div style="font-size: 0.9em; color: #666;">
          ${escapeHtml(address || city)}
        </div>
      `;

      marker.bindPopup(popupContent).openPopup();
    }

    return () => {
      // Cleanup
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [latitude, longitude, address, title, city]);

  return (
    <div>
      <h3 className="font-semibold text-foreground mb-3 flex items-center gap-2">
        <MapPin className="w-5 h-5 text-primary" />
        {language === "es" ? "Ubicación" : "Location"}
      </h3>

      {address && (
        <div className="mb-4 p-3 bg-gray-50 rounded-lg">
          <p className="text-sm text-foreground/70 mb-1">
            {language === "es" ? "Dirección" : "Address"}
          </p>
          <p className="font-semibold text-foreground break-words">{address}</p>
        </div>
      )}

      <div
        ref={mapContainer}
        className="relative z-0 w-full h-72 sm:h-96 rounded-xl border border-border overflow-hidden"
      />

      <p className="text-xs text-foreground/50 mt-2">
        {language === "es"
          ? "Haz click en el marcador para ver más detalles"
          : "Click on the marker for more details"}
      </p>
    </div>
  );
};
