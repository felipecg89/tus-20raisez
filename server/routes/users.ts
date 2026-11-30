import { RequestHandler } from "express";
import { z } from "zod";
import { supabaseAdmin } from "../lib/supabase";

const uuidSchema = z.string().uuid("Identificador de usuario inválido");

const createUserSchema = z
  .object({
    email: z.string().trim().toLowerCase().email("Formato de correo inválido").max(120),
    password: z
      .string()
      .min(12, "La contraseña debe tener al menos 12 caracteres")
      .max(128)
      .regex(/[A-Z]/, "La contraseña debe incluir al menos una letra mayúscula")
      .regex(/[a-z]/, "La contraseña debe incluir al menos una letra minúscula")
      .regex(/[0-9]/, "La contraseña debe incluir al menos un número"),
    role: z.enum(["cliente", "agente", "admin"]).default("cliente"),
  })
  .strict();

const updateUserSchema = z
  .object({
    role: z.enum(["cliente", "agente", "admin"]),
  })
  .strict();

export const getUsers: RequestHandler = async (_req, res) => {
  try {
    const { data: users, error } = await supabaseAdmin
      .from("user_profiles")
      .select("id, email, role, created_at, updated_at")
      .order("created_at", { ascending: false });

    if (error) {
      return res.status(400).json({ error: "No se pudo obtener la lista de usuarios" });
    }

    res.json(users || []);
  } catch {
    res.status(500).json({ error: "Error interno al consultar usuarios" });
  }
};

export const getUserById: RequestHandler = async (req, res) => {
  try {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      return res.status(400).json({ error: parsedId.error.issues[0].message });
    }

    const { data: user, error } = await supabaseAdmin
      .from("user_profiles")
      .select("id, email, role, created_at, updated_at")
      .eq("id", parsedId.data)
      .single();

    if (error || !user) {
      return res.status(404).json({ error: "Usuario no encontrado" });
    }

    res.json(user);
  } catch {
    res.status(500).json({ error: "Error interno al consultar usuario" });
  }
};

export const updateUser: RequestHandler = async (req: any, res) => {
  try {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      return res.status(400).json({ error: parsedId.error.issues[0].message });
    }

    const parsedBody = updateUserSchema.safeParse(req.body);
    if (!parsedBody.success) {
      return res.status(400).json({
        error: "Rol inválido. Debe ser uno de: cliente, agente, admin",
      });
    }
    const { role } = parsedBody.data;

    // Impedir que un administrador se quite a sí mismo el rol de admin
    if (req.user?.id === parsedId.data && role !== "admin") {
      return res.status(400).json({
        error: "Por seguridad no puedes degradar tu propio rol de administrador.",
      });
    }

    const { data: user, error } = await supabaseAdmin
      .from("user_profiles")
      .update({
        role,
        updated_at: new Date().toISOString(),
      })
      .eq("id", parsedId.data)
      .select("id, email, role, created_at, updated_at")
      .single();

    if (error || !user) {
      return res.status(400).json({ error: "No se pudo actualizar el rol del usuario" });
    }

    res.json(user);
  } catch {
    res.status(500).json({ error: "Error interno al actualizar usuario" });
  }
};

export const deleteUser: RequestHandler = async (req: any, res) => {
  try {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      return res.status(400).json({ error: parsedId.error.issues[0].message });
    }

    // Impedir auto-eliminación de la sesión administrativa activa
    if (req.user?.id === parsedId.data) {
      return res.status(400).json({
        error: "Por seguridad no puedes eliminar tu propia cuenta activa.",
      });
    }

    const { error: profileError } = await supabaseAdmin
      .from("user_profiles")
      .delete()
      .eq("id", parsedId.data);

    if (profileError) {
      return res.status(400).json({ error: "No se pudo eliminar el usuario" });
    }

    try {
      await supabaseAdmin.auth.admin.deleteUser(parsedId.data);
    } catch {
      // Ya eliminado por cascada
    }

    res.json({ message: "Usuario eliminado exitosamente" });
  } catch {
    res.status(500).json({ error: "Error interno al eliminar usuario" });
  }
};

export const createUser: RequestHandler = async (req, res) => {
  try {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || "Datos de creación de usuario inválidos",
      });
    }

    const { email, password, role } = parsed.data;

    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

    if (authError || !authData.user) {
      return res.status(400).json({ error: "No se pudo crear la cuenta de autenticación" });
    }

    const { data: profile, error: profileError } = await supabaseAdmin
      .from("user_profiles")
      .upsert({
        id: authData.user.id,
        email,
        role,
        created_at: new Date().toISOString(),
      })
      .select("id, email, role, created_at, updated_at")
      .single();

    if (profileError || !profile) {
      try {
        await supabaseAdmin.auth.admin.deleteUser(authData.user.id);
      } catch {
        // Ignorar error de limpieza
      }
      return res.status(400).json({ error: "No se pudo crear el perfil de usuario" });
    }

    res.status(201).json(profile);
  } catch {
    res.status(500).json({ error: "Error interno al crear usuario" });
  }
};
