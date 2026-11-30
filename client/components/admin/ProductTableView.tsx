import { Product, PRODUCT_CATEGORIES } from "@shared/api";
import { Button } from "@/components/ui/button";
import { Eye } from "lucide-react";

interface ProductTableViewProps {
  products: Product[];
  onViewProduct: (product: Product) => void;
}

export default function ProductTableView({
  products,
  onViewProduct,
}: ProductTableViewProps) {
  const getCategoryLabel = (category: string) => {
    return PRODUCT_CATEGORIES.find((c) => c.value === category)?.labelEs || category;
  };

  if (products.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-slate-400">No hay productos para mostrar</p>
      </div>
    );
  }

  return (
    <>
      {/* Mobile Stacked Cards (< 768px) */}
      <div className="divide-y divide-slate-600 md:hidden">
        {products.map((product) => (
          <div key={product.id} className="p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-white text-sm leading-snug">{product.name}</p>
                <p className="text-xs text-slate-400 mt-0.5">{product.city}</p>
              </div>
              <p className="text-emerald-400 font-bold text-sm shrink-0">
                ${product.price.toLocaleString()}
              </p>
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap gap-1.5">
                <span className="px-2 py-0.5 text-xs bg-slate-600 text-slate-200 rounded capitalize">
                  {product.type}
                </span>
                <span className="px-2 py-0.5 text-xs bg-blue-600 text-white rounded">
                  {getCategoryLabel(product.category)}
                </span>
              </div>
              <Button
                size="sm"
                onClick={() => onViewProduct(product)}
                className="min-h-[40px] px-3 bg-slate-600 hover:bg-slate-500 inline-flex items-center gap-1.5"
              >
                <Eye className="h-4 w-4" />
                Editar
              </Button>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Table (>= 768px) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-600 bg-slate-800">
              <th className="px-4 py-3 text-left text-slate-300 font-semibold">Nombre</th>
              <th className="px-4 py-3 text-left text-slate-300 font-semibold">Ciudad</th>
              <th className="px-4 py-3 text-left text-slate-300 font-semibold">Precio (USD)</th>
              <th className="px-4 py-3 text-left text-slate-300 font-semibold">Tipo</th>
              <th className="px-4 py-3 text-left text-slate-300 font-semibold">Categoría</th>
              <th className="px-4 py-3 text-center text-slate-300 font-semibold">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr
                key={product.id}
                className="border-b border-slate-700 hover:bg-slate-700/50 transition-colors"
              >
                <td className="px-4 py-3 text-slate-200 font-medium">
                  {product.name}
                </td>
                <td className="px-4 py-3 text-slate-300">{product.city}</td>
                <td className="px-4 py-3 text-emerald-400 font-semibold">
                  ${product.price.toLocaleString()}
                </td>
                <td className="px-4 py-3 text-slate-300 capitalize">{product.type}</td>
                <td className="px-4 py-3">
                  <span className="inline-block px-2 py-1 text-xs bg-blue-600 text-white rounded">
                    {getCategoryLabel(product.category)}
                  </span>
                </td>
                <td className="px-4 py-3 text-center">
                  <Button
                    size="sm"
                    onClick={() => onViewProduct(product)}
                    className="min-h-[40px] bg-slate-600 hover:bg-slate-500 inline-flex items-center gap-1.5"
                  >
                    <Eye className="h-4 w-4" />
                    Ver
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
