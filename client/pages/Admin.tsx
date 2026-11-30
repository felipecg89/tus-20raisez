import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from "recharts";
import { AdminStats } from "@shared/api";
import { Package, Mail, FileText, TrendingUp } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { AuthAwareNavbar } from "@/components/AuthAwareNavbar";
import AdminProducts from "@/components/admin/AdminProducts";
import AdminMessages from "@/components/admin/AdminMessages";
import AdminContent from "@/components/admin/AdminContent";
import AdminUsers from "@/components/admin/AdminUsers";
import AdminLegalContent from "@/components/admin/AdminLegalContent";

export default function Admin() {
  const { user } = useAuth();
  const location = useLocation();
  const isAdmin = user?.role === "admin";
  const initialTab =
    (location.state as { tab?: string } | null)?.tab === "users" && isAdmin
      ? "users"
      : "products";

  const [activeTab, setActiveTab] = useState(initialTab);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [contentCount, setContentCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    fetchStats();
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

  const fetchStats = async () => {
    try {
      setLoading(true);
      let nextMessages = 0;
      let nextUnread = 0;
      let nextProducts = 0;

      const [statsRes, productsRes, contentRes] = await Promise.allSettled([
        fetch("/api/stats"),
        fetch("/api/products?limit=1"),
        fetch("/api/content"),
      ]);

      if (statsRes.status === "fulfilled" && statsRes.value.ok) {
        const ct = statsRes.value.headers.get("content-type") || "";
        if (ct.includes("application/json")) {
          const data = await statsRes.value.json();
          nextMessages = Number(data?.totalMessages || 0);
          nextUnread = Number(data?.unreadMessages || 0);
        }
      }

      if (productsRes.status === "fulfilled" && productsRes.value.ok) {
        const ct = productsRes.value.headers.get("content-type") || "";
        if (ct.includes("application/json")) {
          const products = await productsRes.value.json();
          if (typeof products?.pagination?.total === "number") {
            nextProducts = products.pagination.total;
          } else if (Array.isArray(products?.data)) {
            nextProducts = products.data.length;
          } else if (Array.isArray(products)) {
            nextProducts = products.length;
          }
        }
      }

      if (contentRes.status === "fulfilled" && contentRes.value.ok) {
        const ct = contentRes.value.headers.get("content-type") || "";
        if (ct.includes("application/json")) {
          const blocks = await contentRes.value.json();
          if (Array.isArray(blocks)) {
            setContentCount(blocks.length);
          }
        }
      }

      setStats({
        totalProducts: nextProducts,
        totalMessages: nextMessages,
        unreadMessages: nextUnread,
        lastUpdated: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
    } finally {
      setLoading(false);
    }
  };

  const chartData = [
    { name: "Catálogo", total: stats?.totalProducts ?? 0 },
    { name: "Mensajes", total: stats?.totalMessages ?? 0 },
    { name: "Sin leer", total: stats?.unreadMessages ?? 0 },
    { name: "Textos", total: contentCount },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <AuthAwareNavbar />
      <div className="p-3 sm:p-6 md:p-8">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="mb-6 sm:mb-8">
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-1 sm:mb-2">
              Panel Administrativo
            </h1>
            <p className="text-xs sm:text-sm md:text-base text-slate-400">
              Gestiona propiedades, prospectos y contenidos oficiales
            </p>
          </div>

          {/* Stats Grid */}
          {!loading && stats && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">
              <Card className="bg-slate-800 border-slate-700">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3.5 sm:p-6 pb-1.5 sm:pb-2">
                  <CardTitle className="text-xs sm:text-sm font-medium text-slate-200">
                    Propiedades
                  </CardTitle>
                  <Package className="h-4 w-4 text-emerald-500 shrink-0" />
                </CardHeader>
                <CardContent className="p-3.5 sm:p-6 pt-0 sm:pt-0">
                  <div className="text-xl sm:text-2xl font-bold text-white">{stats.totalProducts}</div>
                  <p className="text-[11px] sm:text-xs text-slate-400">Activas en catálogo</p>
                </CardContent>
              </Card>

              <Card className="bg-slate-800 border-slate-700">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3.5 sm:p-6 pb-1.5 sm:pb-2">
                  <CardTitle className="text-xs sm:text-sm font-medium text-slate-200">
                    Mensajes
                  </CardTitle>
                  <Mail className="h-4 w-4 text-blue-500 shrink-0" />
                </CardHeader>
                <CardContent className="p-3.5 sm:p-6 pt-0 sm:pt-0">
                  <div className="text-xl sm:text-2xl font-bold text-white">{stats.totalMessages}</div>
                  <p className="text-[11px] sm:text-xs text-slate-400">Total recibidos</p>
                </CardContent>
              </Card>

              <Card className="bg-slate-800 border-slate-700">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3.5 sm:p-6 pb-1.5 sm:pb-2">
                  <CardTitle className="text-xs sm:text-sm font-medium text-slate-200">
                    Sin leer
                  </CardTitle>
                  <TrendingUp className="h-4 w-4 text-orange-500 shrink-0" />
                </CardHeader>
                <CardContent className="p-3.5 sm:p-6 pt-0 sm:pt-0">
                  <div className="text-xl sm:text-2xl font-bold text-white">{stats.unreadMessages}</div>
                  <p className="text-[11px] sm:text-xs text-slate-400">Requieren atención</p>
                </CardContent>
              </Card>

              <Card className="bg-slate-800 border-slate-700">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3.5 sm:p-6 pb-1.5 sm:pb-2">
                  <CardTitle className="text-xs sm:text-sm font-medium text-slate-200">
                    Contenido
                  </CardTitle>
                  <FileText className="h-4 w-4 text-violet-500 shrink-0" />
                </CardHeader>
                <CardContent className="p-3.5 sm:p-6 pt-0 sm:pt-0">
                  <div className="text-xl sm:text-2xl font-bold text-white">{contentCount}</div>
                  <p className="text-[11px] sm:text-xs text-slate-400">Bloques configurados</p>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Charts (Real Live Counts) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            <Card className="bg-slate-800 border-slate-700">
              <CardHeader className="p-4 sm:p-6">
                <CardTitle className="text-base sm:text-lg text-white">
                  Resumen Operativo en Tiempo Real
                </CardTitle>
              </CardHeader>
              <CardContent className="p-3 sm:p-6 pt-0 sm:pt-0">
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#475569" />
                    <XAxis dataKey="name" stroke="#94a3b8" tick={{ fontSize: 12 }} />
                    <YAxis width={34} stroke="#94a3b8" allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#1e293b", border: "1px solid #475569" }}
                      labelStyle={{ color: "#e2e8f0" }}
                    />
                    <Bar dataKey="total" fill="#10b981" name="Total" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="bg-slate-800 border-slate-700">
              <CardHeader className="p-4 sm:p-6">
                <CardTitle className="text-base sm:text-lg text-white">
                  Indicadores de Atención
                </CardTitle>
              </CardHeader>
              <CardContent className="p-3 sm:p-6 pt-0 sm:pt-0">
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#475569" />
                    <XAxis dataKey="name" stroke="#94a3b8" tick={{ fontSize: 12 }} />
                    <YAxis width={34} stroke="#94a3b8" allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#1e293b", border: "1px solid #475569" }}
                      labelStyle={{ color: "#e2e8f0" }}
                    />
                    <Line
                      type="monotone"
                      dataKey="total"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      name="Registros"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Tabs for Management */}
          <Card className="bg-slate-800 border-slate-700">
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="text-lg sm:text-xl md:text-2xl text-white">
                Gestión de Plataforma
              </CardTitle>
            </CardHeader>
            <CardContent className="p-3 sm:p-6 pt-0 sm:pt-0">
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList
                  className={`flex overflow-x-auto no-scrollbar snap-x md:grid w-full bg-slate-700 h-auto p-1 gap-1 ${
                    isAdmin ? "md:grid-cols-5" : "md:grid-cols-4"
                  }`}
                >
                  <TabsTrigger
                    value="products"
                    className="shrink-0 snap-start min-h-[44px] data-[state=active]:bg-emerald-600 data-[state=active]:text-white text-slate-200 text-xs sm:text-sm leading-tight py-2 px-3"
                  >
                    Propiedades y Salones
                  </TabsTrigger>
                  <TabsTrigger
                    value="legal"
                    className="shrink-0 snap-start min-h-[44px] data-[state=active]:bg-amber-600 data-[state=active]:text-white text-slate-200 text-xs sm:text-sm leading-tight py-2 px-3"
                  >
                    Leyes y Trámites
                  </TabsTrigger>
                  <TabsTrigger
                    value="messages"
                    className="shrink-0 snap-start min-h-[44px] data-[state=active]:bg-blue-600 data-[state=active]:text-white text-slate-200 text-xs sm:text-sm leading-tight py-2 px-3"
                  >
                    Mensajes
                  </TabsTrigger>
                  <TabsTrigger
                    value="content"
                    className="shrink-0 snap-start min-h-[44px] data-[state=active]:bg-violet-600 data-[state=active]:text-white text-slate-200 text-xs sm:text-sm leading-tight py-2 px-3"
                  >
                    Textos del Sitio
                  </TabsTrigger>
                  {isAdmin && (
                    <TabsTrigger
                      value="users"
                      className="shrink-0 snap-start min-h-[44px] data-[state=active]:bg-orange-600 data-[state=active]:text-white text-slate-200 text-xs sm:text-sm leading-tight py-2 px-3"
                    >
                      Usuarios
                    </TabsTrigger>
                  )}
                </TabsList>

                <TabsContent value="products" className="mt-4">
                  <AdminProducts onUpdate={fetchStats} />
                </TabsContent>

                <TabsContent value="legal" className="mt-4">
                  <AdminLegalContent />
                </TabsContent>

                <TabsContent value="messages" className="mt-4">
                  <AdminMessages onUpdate={fetchStats} />
                </TabsContent>

                <TabsContent value="content" className="mt-4">
                  <AdminContent onUpdate={fetchStats} />
                </TabsContent>

                {isAdmin && (
                  <TabsContent value="users" className="mt-4">
                    <AdminUsers />
                  </TabsContent>
                )}
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
