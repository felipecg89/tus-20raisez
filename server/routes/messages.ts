import { RequestHandler } from "express";
import { z } from "zod";
import { Message } from "@shared/api";
import { supabaseAdmin } from "../lib/supabase";
import { sendContactNotificationEmail } from "../lib/mailer";

const messageIdSchema = z.string().trim().regex(/^[a-zA-Z0-9_-]{1,64}$/, "Identificador inválido");

const createMessageSchema = z
  .object({
    name: z.string().trim().min(2, "Ingresa tu nombre completo").max(100),
    whatsapp: z.string().trim().min(7, "Ingresa un teléfono o WhatsApp válido").max(30),
    email: z.string().trim().toLowerCase().email("Formato de correo electrónico inválido").max(100),
    city: z.string().trim().min(2, "Ingresa tu ciudad").max(100),
    message: z.string().trim().max(2000).optional().default(""),
    _honeypot: z.string().max(200).optional().default(""),
  })
  .strict();

// Sin prospectos demo ficticios en producción
let inMemoryMessages: Message[] = [];

export const getMessages: RequestHandler = async (_req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from("contact_messages")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && Array.isArray(data)) {
      const mapped = data.map((m: any) => ({
        id: m.id,
        name: m.name,
        whatsapp: m.whatsapp,
        email: m.email,
        city: m.city || "",
        message: m.message || "",
        createdAt: m.created_at,
        read: !!m.read,
      }));
      return res.json(mapped);
    }
  } catch (e) {
    console.warn("Supabase contact_messages fallback:", e);
  }

  return res.json(inMemoryMessages);
};

export const getMessage: RequestHandler = async (req, res) => {
  const parsedId = messageIdSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ error: "Identificador inválido" });
  }
  const id = parsedId.data;

  try {
    const { data, error } = await supabaseAdmin
      .from("contact_messages")
      .select("*")
      .eq("id", id)
      .single();

    if (!error && data) {
      return res.json({
        id: data.id,
        name: data.name,
        whatsapp: data.whatsapp,
        email: data.email,
        city: data.city || "",
        message: data.message || "",
        createdAt: data.created_at,
        read: !!data.read,
      });
    }
  } catch {
    // Fallback en memoria si aplica
  }

  const message = inMemoryMessages.find((m) => m.id === id);
  if (!message) {
    return res.status(404).json({ error: "Mensaje no encontrado" });
  }
  return res.json(message);
};

export const createMessage: RequestHandler = async (req, res) => {
  // Blindaje Anti-Bot antes de validar: descartar silenciosamente si rellena _honeypot
  if (req.body && typeof req.body === "object" && req.body._honeypot) {
    return res.status(201).json({ id: "ok", message: "Mensaje recibido", emailSent: true });
  }

  const parsed = createMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || "Datos del formulario inválidos",
    });
  }

  const {
    name: cleanName,
    whatsapp: cleanWhatsapp,
    email: cleanEmail,
    city: cleanCity,
    message: cleanMessage,
  } = parsed.data;

  let savedMessage: Message | null = null;

  try {
    const { data, error } = await supabaseAdmin
      .from("contact_messages")
      .insert([
        {
          name: cleanName,
          whatsapp: cleanWhatsapp,
          email: cleanEmail,
          city: cleanCity,
          message: cleanMessage,
          read: false,
        },
      ])
      .select()
      .single();

    if (!error && data) {
      savedMessage = {
        id: data.id,
        name: data.name,
        whatsapp: data.whatsapp,
        email: data.email,
        city: data.city,
        message: data.message,
        createdAt: data.created_at,
        read: data.read,
      };
    }
  } catch (e) {
    console.warn("Error inserting message into Supabase:", e);
  }

  if (!savedMessage) {
    savedMessage = {
      id: Date.now().toString(),
      name: cleanName,
      whatsapp: cleanWhatsapp,
      email: cleanEmail,
      city: cleanCity,
      message: cleanMessage,
      createdAt: new Date().toISOString(),
      read: false,
    };

    inMemoryMessages.unshift(savedMessage);
    if (inMemoryMessages.length > 50) {
      inMemoryMessages.length = 50;
    }
  }

  // Enviar notificación automática por SMTP de Hostinger a asesor-patrimonial@tusraices.click
  const emailResult = await sendContactNotificationEmail({
    name: cleanName,
    whatsapp: cleanWhatsapp,
    email: cleanEmail,
    city: cleanCity,
    message: cleanMessage,
  });

  if (!emailResult.sent) {
    return res.status(500).json({
      error:
        "No pudimos procesar el envío automático en este momento. Por favor intenta de nuevo o escríbenos por WhatsApp.",
      emailSent: false,
      savedMessageId: savedMessage.id,
    });
  }

  return res.status(201).json({
    ...savedMessage,
    emailSent: true,
  });
};

export const markMessageAsRead: RequestHandler = async (req, res) => {
  const parsedId = messageIdSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ error: "Identificador inválido" });
  }
  const id = parsedId.data;

  try {
    const { data, error } = await supabaseAdmin
      .from("contact_messages")
      .update({ read: true })
      .eq("id", id)
      .select()
      .single();

    if (!error && data) {
      return res.json({
        id: data.id,
        name: data.name,
        whatsapp: data.whatsapp,
        email: data.email,
        city: data.city,
        message: data.message,
        createdAt: data.created_at,
        read: data.read,
      });
    }
  } catch {
    // Fallback
  }

  const messageIndex = inMemoryMessages.findIndex((m) => m.id === id);
  if (messageIndex === -1) {
    return res.status(404).json({ error: "Mensaje no encontrado" });
  }

  inMemoryMessages[messageIndex].read = true;
  return res.json(inMemoryMessages[messageIndex]);
};

export const deleteMessage: RequestHandler = async (req, res) => {
  const parsedId = messageIdSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ error: "Identificador inválido" });
  }
  const id = parsedId.data;

  try {
    const { error } = await supabaseAdmin.from("contact_messages").delete().eq("id", id);
    if (!error) {
      return res.json({ success: true, id });
    }
  } catch {
    // Fallback
  }

  const messageIndex = inMemoryMessages.findIndex((m) => m.id === id);
  if (messageIndex === -1) {
    return res.status(404).json({ error: "Mensaje no encontrado" });
  }

  const deletedMessage = inMemoryMessages[messageIndex];
  inMemoryMessages.splice(messageIndex, 1);
  return res.json(deletedMessage);
};

export const getStats: RequestHandler = async (_req, res) => {
  try {
    const { data: messagesData, error } = await supabaseAdmin
      .from("contact_messages")
      .select("read");

    if (!error && Array.isArray(messagesData)) {
      const unreadCount = messagesData.filter((m: any) => !m.read).length;
      return res.json({
        totalMessages: messagesData.length,
        unreadMessages: unreadCount,
      });
    }
  } catch {
    // Fallback
  }

  const unreadCount = inMemoryMessages.filter((m) => !m.read).length;
  return res.json({
    totalMessages: inMemoryMessages.length,
    unreadMessages: unreadCount,
  });
};
