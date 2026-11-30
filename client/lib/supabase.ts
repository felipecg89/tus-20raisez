import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error(
    "[SEGURIDAD] Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY en las variables de entorno (.env)."
  );
}

export const supabase = createClient(
  SUPABASE_URL || "https://placeholder-configurar-env.supabase.co",
  SUPABASE_ANON_KEY || "configurar-vite-supabase-anon-key",
  {
    auth: {
      storage: typeof window !== "undefined" ? window.sessionStorage : undefined,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  }
);
