import { useState, useEffect } from "react";
import { useAuth, UserRole } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { MoreVertical, Trash2, Edit2, Plus } from "lucide-react";

interface User {
  id: string;
  email: string;
  role: UserRole;
  created_at: string;
}

interface CreateUserForm {
  email: string;
  password: string;
  role: UserRole;
}

const sanitizeEmail = (raw: string) =>
  raw.replace(/[\s\u00A0\u200B-\u200D\uFEFF]+/g, "").toLowerCase();

export default function AdminUsers() {
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [deleteUserId, setDeleteUserId] = useState<string | null>(null);
  const [newUser, setNewUser] = useState<CreateUserForm>({
    email: "",
    password: "",
    role: "agente",
  });
  const [editingRole, setEditingRole] = useState<UserRole>("agente");

  useEffect(() => {
    if (currentUser?.role === "admin") {
      fetchUsers();
    } else {
      setLoading(false);
    }
  }, [currentUser?.role]);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/users");
      if (!response.ok) throw new Error("Error fetching users");
      const data = await response.json();
      setUsers(Array.isArray(data) ? data : []);
    } catch {
      toast({
        title: "Error",
        description: "No se pudieron cargar los usuarios",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanEmail = sanitizeEmail(newUser.email);
    if (!cleanEmail || !newUser.password) {
      toast({
        title: "Error",
        description: "Email y contraseña son requeridos",
        variant: "destructive",
      });
      return;
    }

    try {
      const response = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...newUser, email: cleanEmail }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || "Error al crear usuario");
      }

      toast({
        title: "Éxito",
        description: "Usuario creado exitosamente",
      });

      setNewUser({ email: "", password: "", role: "agente" });
      setShowCreateForm(false);
      fetchUsers();
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Error al crear usuario",
        variant: "destructive",
      });
    }
  };

  const handleUpdateRole = async (userId: string) => {
    try {
      const response = await fetch(`/api/users/${userId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: editingRole }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || "Error al actualizar rol");
      }

      toast({
        title: "Éxito",
        description: "Rol actualizado exitosamente",
      });

      setEditingUserId(null);
      fetchUsers();
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Error al actualizar rol",
        variant: "destructive",
      });
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteUserId) return;

    try {
      const response = await fetch(`/api/users/${deleteUserId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || "Error al eliminar usuario");
      }

      const result = await response.json().catch(() => ({}));

      toast({
        title: "Éxito",
        description: result.message || "Usuario eliminado exitosamente",
      });

      setDeleteUserId(null);
      fetchUsers();
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Error al eliminar usuario",
        variant: "destructive",
      });
    }
  };

  if (!currentUser || currentUser.role !== "admin") {
    return (
      <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
        Solo los administradores pueden gestionar usuarios.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header con botón crear */}
      <div className="flex flex-wrap justify-between items-center gap-2">
        <h2 className="text-lg sm:text-2xl font-bold text-white">Gestión de Usuarios</h2>
        <Button
          onClick={() => setShowCreateForm(!showCreateForm)}
          className="bg-emerald-600 hover:bg-emerald-700 min-h-[44px]"
        >
          <Plus className="h-4 w-4 mr-2" />
          {showCreateForm ? "Cancelar" : "Nuevo Usuario"}
        </Button>
      </div>

      {/* Formulario de creación */}
      {showCreateForm && (
        <Card className="bg-slate-800 border-slate-700">
          <CardHeader>
            <CardTitle className="text-white text-lg">Crear Nuevo Usuario Interno</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateUser} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Email
                </label>
                <Input
                  type="email"
                  inputMode="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: sanitizeEmail(e.target.value) })}
                  placeholder="asesor@tusraices.click"
                  className="bg-slate-700 border-slate-600 text-white min-h-[44px]"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Contraseña (mínimo 8 caracteres)
                </label>
                <Input
                  type="password"
                  minLength={8}
                  value={newUser.password}
                  onChange={(e) =>
                    setNewUser({ ...newUser, password: e.target.value })
                  }
                  placeholder="••••••••"
                  className="bg-slate-700 border-slate-600 text-white min-h-[44px]"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Rol
                </label>
                <Select
                  value={newUser.role}
                  onValueChange={(value) =>
                    setNewUser({ ...newUser, role: value as UserRole })
                  }
                >
                  <SelectTrigger className="bg-slate-700 border-slate-600 text-white min-h-[44px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-700 border-slate-600">
                    <SelectItem value="agente" className="text-white">Agente / Asesor</SelectItem>
                    <SelectItem value="admin" className="text-white">Administrador</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button
                type="submit"
                className="w-full min-h-[44px] bg-emerald-600 hover:bg-emerald-700"
              >
                Crear Usuario
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Lista de usuarios: Tarjetas en móvil (< 640px) + Tabla en escritorio */}
      {loading ? (
        <div className="text-center py-8 text-slate-400">Cargando usuarios...</div>
      ) : users.length === 0 ? (
        <div className="text-center py-8 text-slate-400">No hay usuarios registrados</div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="space-y-3 sm:hidden">
            {users.map((u) => (
              <div
                key={u.id}
                className="p-4 rounded-xl bg-slate-700/60 border border-slate-600 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white break-all">{u.email}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Alta: {new Date(u.created_at).toLocaleDateString("es-MX")}
                    </p>
                  </div>
                  <span className="shrink-0 px-2.5 py-1 bg-slate-800 rounded-md text-xs font-medium text-emerald-300 capitalize">
                    {u.role}
                  </span>
                </div>

                {editingUserId === u.id ? (
                  <div className="space-y-2 pt-2 border-t border-slate-600">
                    <Select
                      value={editingRole}
                      onValueChange={(value) => setEditingRole(value as UserRole)}
                    >
                      <SelectTrigger className="bg-slate-600 border-slate-500 text-white min-h-[44px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-slate-700 border-slate-600">
                        <SelectItem value="cliente" className="text-white">Sin acceso (Cliente)</SelectItem>
                        <SelectItem value="agente" className="text-white">Agente</SelectItem>
                        <SelectItem value="admin" className="text-white">Administrador</SelectItem>
                      </SelectContent>
                    </Select>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        onClick={() => handleUpdateRole(u.id)}
                        className="bg-emerald-600 hover:bg-emerald-700 min-h-[44px]"
                      >
                        Guardar
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setEditingUserId(null)}
                        className="border-slate-500 text-slate-200 hover:bg-slate-600 min-h-[44px]"
                      >
                        Cancelar
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2 pt-2 border-t border-slate-600">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setEditingUserId(u.id);
                        setEditingRole(u.role);
                      }}
                      className="flex-1 min-h-[44px] border-slate-500 text-slate-200 hover:bg-slate-600"
                    >
                      <Edit2 className="h-4 w-4 mr-1.5" />
                      Rol
                    </Button>
                    {currentUser.id !== u.id && (
                      <Button
                        variant="destructive"
                        onClick={() => setDeleteUserId(u.id)}
                        className="min-h-[44px] bg-red-600 hover:bg-red-700 px-3"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-sm text-slate-300">
              <thead className="border-b border-slate-600">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold">Email</th>
                  <th className="px-4 py-3 text-left font-semibold">Rol</th>
                  <th className="px-4 py-3 text-left font-semibold">Creado</th>
                  <th className="px-4 py-3 text-right font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr
                    key={u.id}
                    className="border-b border-slate-700 hover:bg-slate-700/50"
                  >
                    <td className="px-4 py-3 break-all">{u.email}</td>
                    <td className="px-4 py-3">
                      {editingUserId === u.id ? (
                        <Select
                          value={editingRole}
                          onValueChange={(value) =>
                            setEditingRole(value as UserRole)
                          }
                        >
                          <SelectTrigger className="bg-slate-600 border-slate-500 text-white w-40 min-h-[40px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-slate-700 border-slate-600">
                            <SelectItem value="cliente" className="text-white">Sin acceso (Cliente)</SelectItem>
                            <SelectItem value="agente" className="text-white">Agente</SelectItem>
                            <SelectItem value="admin" className="text-white">Administrador</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className="inline-block px-2.5 py-1 bg-slate-700 rounded text-xs font-medium capitalize">
                          {u.role}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {new Date(u.created_at).toLocaleDateString("es-MX")}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {editingUserId === u.id ? (
                        <div className="flex gap-2 justify-end">
                          <Button
                            size="sm"
                            onClick={() => handleUpdateRole(u.id)}
                            className="bg-emerald-600 hover:bg-emerald-700 min-h-[40px]"
                          >
                            Guardar
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingUserId(null)}
                            className="border-slate-600 text-slate-300 hover:bg-slate-700 min-h-[40px]"
                          >
                            Cancelar
                          </Button>
                        </div>
                      ) : (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-slate-600 text-slate-300 hover:bg-slate-700 min-h-[40px] min-w-[40px]"
                            >
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            className="bg-slate-700 border-slate-600"
                          >
                            <DropdownMenuItem
                              onClick={() => {
                                setEditingUserId(u.id);
                                setEditingRole(u.role);
                              }}
                              className="text-slate-200 cursor-pointer hover:bg-slate-600 min-h-[40px]"
                            >
                              <Edit2 className="h-4 w-4 mr-2" />
                              Editar Rol
                            </DropdownMenuItem>
                            {currentUser.id !== u.id && (
                              <DropdownMenuItem
                                onClick={() => setDeleteUserId(u.id)}
                                className="text-red-400 cursor-pointer hover:bg-slate-600 min-h-[40px]"
                              >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Eliminar
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Dialog de confirmación de eliminación */}
      <AlertDialog open={!!deleteUserId} onOpenChange={() => setDeleteUserId(null)}>
        <AlertDialogContent className="bg-slate-800 border-slate-700">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">
              ¿Eliminar usuario?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              Esta acción no se puede deshacer. La cuenta perderá todo acceso de inmediato.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-slate-600 text-slate-300 hover:bg-slate-700 min-h-[44px]">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteUser}
              className="bg-red-600 hover:bg-red-700 min-h-[44px]"
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
