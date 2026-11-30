import { RequestHandler } from "express";
import { z } from "zod";
import { supabaseAdmin, createEphemeralSupabaseClient } from "../lib/supabase";

const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email("Correo electrónico inválido").max(120),
    password: z.string().min(1, "Contraseña requerida").max(128),
  })
  .strict();

export const login: RequestHandler = async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Formato de credenciales inválido",
      });
    }

    const { email, password } = parsed.data;

    const authClient = createEphemeralSupabaseClient();
    const { data, error } = await authClient.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user || !data.session) {
      return res.status(401).json({
        error: "Credenciales inválidas",
      });
    }

    const { data: profileData, error: profileError } = await supabaseAdmin
      .from("user_profiles")
      .select("role, created_at")
      .eq("id", data.user.id)
      .single();

    const role = profileData?.role;
    if (profileError || !role || (role !== "admin" && role !== "agente")) {
      await supabaseAdmin.auth.admin.signOut(data.session.access_token).catch(() => {});
      return res.status(403).json({
        error: "Acceso restringido únicamente a personal autorizado.",
      });
    }

    return res.json({
      user: {
        id: data.user.id,
        email: data.user.email,
        role,
        createdAt: profileData.created_at || data.user.created_at,
      },
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at,
      },
    });
  } catch {
    console.error("Login error");
    res.status(500).json({
      error: "Error interno de autenticación",
    });
  }
};

export const signup: RequestHandler = async (_req, res) => {
  return res.status(403).json({
    error: "El registro público está deshabilitado. Solo un administrador puede dar de alta cuentas.",
  });
};

export const getSession: RequestHandler = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const token = authHeader.slice(7);

    const {
      data: { user },
      error,
    } = await supabaseAdmin.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({ error: "Invalid token" });
    }

    const { data: profileData } = await supabaseAdmin
      .from("user_profiles")
      .select("role, created_at")
      .eq("id", user.id)
      .single();

    const role = profileData?.role || "cliente";
    if (role !== "admin" && role !== "agente") {
      return res.status(403).json({ error: "Acceso restringido únicamente a personal autorizado." });
    }

    return res.json({
      user: {
        id: user.id,
        email: user.email,
        role,
        createdAt: profileData?.created_at || user.created_at,
      },
    });
  } catch (error) {
    console.error("Get session error:", error);
    res.status(500).json({
      error: "Internal server error",
    });
  }
};
