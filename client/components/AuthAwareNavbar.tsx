import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { PRIVATE_ROUTES } from "@/lib/routes";
import { Button } from "@/components/ui/button";
import { Menu, X, LogOut, LayoutDashboard } from "lucide-react";

export const AuthAwareNavbar: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { user, isAuthenticated, signOut } = useAuth();
  const navigate = useNavigate();

  if (!isAuthenticated) {
    return null;
  }

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate("/");
    } catch (error) {
      console.error("Error signing out:", error);
    }
  };

  return (
    <nav className="bg-slate-800 border-b border-slate-700 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <img
              src="/logo.png"
              alt="Tus Raíces MX"
              className="h-10 w-auto object-contain bg-white rounded-lg px-2 py-0.5"
            />
          </Link>

          <div className="hidden md:flex items-center gap-4 min-w-0">
            <div className="flex items-center gap-3 px-3 py-1.5 bg-slate-700 rounded-lg max-w-xs">
              <div className="min-w-0">
                <p className="text-sm text-slate-300 truncate">{user?.email}</p>
                <p className="text-xs text-slate-400 capitalize">{user?.role}</p>
              </div>
            </div>
            <Button
              onClick={() => navigate(PRIVATE_ROUTES.admin)}
              variant="outline"
              className="border-slate-600 text-slate-300 hover:text-white hover:bg-slate-700 min-h-[44px]"
            >
              <LayoutDashboard className="h-4 w-4 mr-2" />
              Panel
            </Button>
            <Button
              onClick={handleSignOut}
              variant="destructive"
              className="bg-red-600 hover:bg-red-700 min-h-[44px]"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Cerrar Sesión
            </Button>
          </div>

          <div className="md:hidden">
            <button
              type="button"
              onClick={() => setIsOpen(!isOpen)}
              className="text-slate-300 hover:text-white focus:outline-none min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-slate-700"
              aria-label={isOpen ? "Cerrar menú" : "Abrir menú"}
            >
              {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {isOpen && (
          <div className="md:hidden pb-4 space-y-2.5">
            <div className="px-3 py-2 bg-slate-700 rounded-lg">
              <p className="text-sm text-slate-200 break-all">{user?.email}</p>
              <p className="text-xs text-slate-400 capitalize">{user?.role}</p>
            </div>
            <Button
              onClick={() => {
                navigate(PRIVATE_ROUTES.admin);
                setIsOpen(false);
              }}
              variant="outline"
              className="w-full min-h-[44px] border-slate-600 text-slate-300 hover:text-white hover:bg-slate-700"
            >
              <LayoutDashboard className="h-4 w-4 mr-2" />
              Panel Administrativo
            </Button>
            <Button
              onClick={() => {
                handleSignOut();
                setIsOpen(false);
              }}
              variant="destructive"
              className="w-full min-h-[44px] bg-red-600 hover:bg-red-700"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Cerrar Sesión
            </Button>
          </div>
        )}
      </div>
    </nav>
  );
};
