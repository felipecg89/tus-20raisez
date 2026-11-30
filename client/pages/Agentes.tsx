import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { AuthAwareNavbar } from "@/components/AuthAwareNavbar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PRIVATE_ROUTES } from "@/lib/routes";
import { Database, Home, Users } from "lucide-react";

export default function Agentes() {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

  const isAgentOrAdmin = user?.role === "agente" || user?.role === "admin";

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <AuthAwareNavbar />

      <div className="max-w-7xl mx-auto p-4 md:p-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-2">
            Panel de Operación Interna
          </h1>
          <p className="text-sm sm:text-base text-slate-400 break-all">
            Bienvenido, <span className="text-emerald-400">{user?.email}</span>
          </p>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {/* Card: Gestionar Propiedades - Visible para agentes y admins */}
          {isAgentOrAdmin && (
            <Card className="bg-slate-800 border-slate-700 hover:border-emerald-500 transition-colors">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-emerald-400 text-lg sm:text-xl">
                  <Home className="h-5 w-5 shrink-0" />
                  Catálogo, Mensajes y Contenido
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-slate-400 text-sm">
                  Accede al panel interno para publicar propiedades, atender prospectos y actualizar información legal.
                </p>
                <Button
                  onClick={() => navigate(PRIVATE_ROUTES.admin)}
                  className="w-full min-h-[44px] bg-emerald-600 hover:bg-emerald-700"
                >
                  <Database className="h-4 w-4 mr-2" />
                  Ir al Panel Operativo
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Card: Gestión de Usuarios - Visible solo para admins */}
          {user?.role === "admin" && (
            <Card className="bg-slate-800 border-slate-700 hover:border-blue-500 transition-colors">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-blue-400 text-lg sm:text-xl">
                  <Users className="h-5 w-5 shrink-0" />
                  Administración de Usuarios y Roles
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-slate-400 text-sm">
                  Gestiona cuentas autorizadas de asesores y administradores con control estricto de roles.
                </p>
                <Button
                  onClick={() => navigate(PRIVATE_ROUTES.admin, { state: { tab: "users" } })}
                  className="w-full min-h-[44px] bg-blue-600 hover:bg-blue-700"
                >
                  Gestionar Usuarios
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Tabs for more detailed information */}
        <Card className="bg-slate-800 border-slate-700">
          <CardHeader>
            <CardTitle className="text-white text-lg sm:text-xl">Información de Sesión</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="profile" className="w-full">
              <TabsList className="bg-slate-700 border-slate-600 h-auto p-1">
                <TabsTrigger
                  value="profile"
                  className="data-[state=active]:bg-slate-600 text-slate-300 min-h-[40px] px-4"
                >
                  Perfil
                </TabsTrigger>
                <TabsTrigger
                  value="permissions"
                  className="data-[state=active]:bg-slate-600 text-slate-300 min-h-[40px] px-4"
                >
                  Permisos
                </TabsTrigger>
              </TabsList>

              <TabsContent value="profile" className="space-y-4 mt-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="min-w-0">
                    <p className="text-sm text-slate-500 mb-1">Email</p>
                    <p className="text-white font-medium break-all">{user?.email}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-500 mb-1">Rol</p>
                    <p className="text-white font-medium capitalize">{user?.role}</p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm text-slate-500 mb-1">ID de Usuario</p>
                    <p className="text-white font-mono text-xs sm:text-sm break-all">{user?.id}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-500 mb-1">Cuenta Creada</p>
                    <p className="text-white font-medium">
                      {user?.createdAt
                        ? new Date(user.createdAt).toLocaleDateString("es-MX")
                        : "Activa"}
                    </p>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="permissions" className="space-y-4 mt-4">
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-3 bg-slate-700 rounded-lg">
                    <div className="w-2 h-2 bg-emerald-500 rounded-full shrink-0"></div>
                    <span className="text-slate-300 text-sm">
                      {isAgentOrAdmin ? "✓" : "✗"} Alta y edición de propiedades, salones y artículos legales
                    </span>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-slate-700 rounded-lg">
                    <div className={`w-2 h-2 rounded-full shrink-0 ${user?.role === "admin" ? "bg-blue-500" : "bg-slate-600"}`}></div>
                    <span className="text-slate-300 text-sm">
                      {user?.role === "admin" ? "✓" : "✗"} Eliminación definitiva y gestión de usuarios internos
                    </span>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
