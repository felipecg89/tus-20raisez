import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Product, PRODUCT_CATEGORIES } from "@shared/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Grid3x3, List } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { PRIVATE_ROUTES } from "@/lib/routes";
import ProductTableView from "./ProductTableView";

interface AdminProductsProps {
  onUpdate: () => void;
}

export default function AdminProducts({ onUpdate: _onUpdate }: AdminProductsProps) {
  const navigate = useNavigate();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    const controller = new AbortController();
    fetchProducts(controller.signal);
    return () => controller.abort();
  }, [currentPage, debouncedSearch, categoryFilter]);

  const fetchProducts = async (signal?: AbortSignal) => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.append("page", currentPage.toString());
      params.append("limit", "20");
      if (debouncedSearch) {
        params.append("search", debouncedSearch);
      }
      if (categoryFilter) {
        params.append("category", categoryFilter);
      }

      const response = await fetch(`/api/products?${params}`, { signal });
      const contentType = response.headers.get("content-type") || "";
      if (response.ok && contentType.includes("application/json")) {
        const result = await response.json();
        if (result.data) {
          setProducts(result.data);
          setTotalPages(result.pagination?.totalPages || 1);
        } else {
          setProducts(Array.isArray(result) ? result : []);
        }
      } else {
        let query = supabase.from("products").select("*");
        if (categoryFilter) query = query.eq("category", categoryFilter);
        const { data: supaProducts } = await query;
        if (supaProducts) {
          setProducts(
            supaProducts.map((p: any) => ({
              id: p.id,
              name: p.name,
              description: p.description,
              price: p.price,
              city: p.city,
              state: p.state,
              type: p.type,
              category: p.category,
              isCommercial: p.is_commercial,
              capacity: p.capacity,
              rentalPeriod: p.rental_period,
              image: p.main_image_url || p.image,
              features: p.features || [],
              bedrooms: p.bedrooms,
              bathrooms: p.bathrooms,
              area: p.area,
              floors: p.floors,
              createdAt: p.created_at || new Date().toISOString(),
              updatedAt: p.updated_at || new Date().toISOString(),
            }))
          );
        }
      }
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      toast.error("Error al cargar productos");
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  };

  const handleViewProduct = (product: Product) => {
    navigate(PRIVATE_ROUTES.adminProductDetail(product.id));
  };

  return (
    <div className="space-y-4">
      <div className="space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-semibold text-white">Catálogo</h3>
            <div className="flex gap-1 border border-slate-600 rounded-xl p-1">
              <Button
                size="sm"
                onClick={() => setViewMode("cards")}
                aria-label="Vista en tarjetas"
                className={`min-h-[40px] min-w-[40px] ${
                  viewMode === "cards"
                    ? "bg-slate-600 text-white"
                    : "bg-transparent text-slate-400 hover:text-white"
                } transition-colors`}
              >
                <Grid3x3 className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                onClick={() => setViewMode("table")}
                aria-label="Vista en tabla"
                className={`min-h-[40px] min-w-[40px] ${
                  viewMode === "table"
                    ? "bg-slate-600 text-white"
                    : "bg-transparent text-slate-400 hover:text-white"
                } transition-colors`}
              >
                <List className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <Button
            onClick={() => navigate(PRIVATE_ROUTES.adminProductDetail("new"))}
            className="bg-emerald-600 hover:bg-emerald-700 min-h-[44px]"
          >
            <Plus className="h-4 w-4 mr-2" />
            Nuevo Inmueble
          </Button>
        </div>

        <div className="flex gap-2.5 flex-col md:flex-row">
          <Input
            placeholder="Buscar por nombre, ciudad o descripción..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="bg-slate-600 border-slate-500 text-white placeholder-slate-400 flex-1 min-h-[44px]"
          />
          <Select
            value={categoryFilter || "all"}
            onValueChange={(value) => {
              setCategoryFilter(value === "all" ? "" : value);
              setCurrentPage(1);
            }}
          >
            <SelectTrigger className="bg-slate-600 border-slate-500 text-white w-full md:w-64 min-h-[44px]">
              <SelectValue placeholder="Filtrar por categoría" />
            </SelectTrigger>
            <SelectContent className="bg-slate-600 border-slate-500">
              <SelectItem value="all" className="text-white">Todas las categorías</SelectItem>
              {PRODUCT_CATEGORIES.map((cat) => (
                <SelectItem key={cat.value} value={cat.value} className="text-white">
                  {cat.labelEs}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {viewMode === "table" ? (
        <div className="bg-slate-700 rounded-xl border border-slate-600 overflow-hidden">
          <ProductTableView
            products={products}
            onViewProduct={handleViewProduct}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {products.map((product) => (
            <Card
              key={product.id}
              className="bg-slate-700 border-slate-600 overflow-hidden flex flex-col cursor-pointer hover:border-slate-500 transition-colors"
              onClick={() => handleViewProduct(product)}
            >
              {product.image && (
                <div className="w-full aspect-video bg-slate-600 overflow-hidden flex items-center justify-center">
                  <img
                    src={product.image}
                    alt={product.name}
                    className="w-full h-full object-contain hover:scale-105 transition-transform duration-300"
                  />
                </div>
              )}
              <CardHeader className="p-4 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2">
                  <div className="min-w-0">
                    <CardTitle className="text-base sm:text-xl text-white leading-snug">
                      {product.name}
                    </CardTitle>
                    <p className="text-xs sm:text-sm text-slate-400 mt-1">{product.city}</p>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <p className="text-base sm:text-lg font-bold text-emerald-400">
                      ${product.price.toLocaleString()} USD
                    </p>
                    <div className="flex flex-wrap gap-1 sm:justify-end mt-1">
                      <span className="inline-block px-2 py-0.5 text-xs bg-slate-600 text-slate-200 rounded">
                        {product.type}
                      </span>
                      <span className="inline-block px-2 py-0.5 text-xs bg-blue-600 text-white rounded">
                        {PRODUCT_CATEGORIES.find((c) => c.value === product.category)?.labelEs ||
                          product.category}
                      </span>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-4 sm:p-6 pt-0 sm:pt-0">
                <p className="text-slate-300 text-sm mb-3 line-clamp-2">{product.description}</p>
                {product.features.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {product.features.slice(0, 5).map((feature, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-1 text-xs bg-slate-600 text-slate-200 rounded"
                      >
                        {feature}
                      </span>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {products.length === 0 && (
        <Card className="bg-slate-700 border-slate-600">
          <CardContent className="pt-6">
            <p className="text-center text-slate-400">
              No hay inmuebles registrados aún. ¡Haz clic en "Nuevo Inmueble" para publicar el primero!
            </p>
          </CardContent>
        </Card>
      )}

      {totalPages > 1 && (
        <div className="flex flex-wrap justify-center items-center gap-3 mt-6">
          <Button
            onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
            disabled={currentPage === 1}
            className="min-h-[44px] bg-slate-600 hover:bg-slate-500 disabled:opacity-50"
          >
            Anterior
          </Button>
          <span className="text-white text-sm">
            Página {currentPage} de {totalPages}
          </span>
          <Button
            onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
            disabled={currentPage === totalPages}
            className="min-h-[44px] bg-slate-600 hover:bg-slate-500 disabled:opacity-50"
          >
            Siguiente
          </Button>
        </div>
      )}
    </div>
  );
}
