import "dotenv/config";
import express from "express";
import cors from "cors";
import { requireAuth, requireAdminOrAgent, requireAdmin } from "./middleware/auth";
import { login, signup, getSession } from "./routes/auth";
import {
  getProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
} from "./routes/products";
import {
  getMessages,
  getMessage,
  createMessage,
  markMessageAsRead,
  deleteMessage,
  getStats,
} from "./routes/messages";
import {
  getContent,
  getContentBlock,
  updateContent,
  createContent,
  deleteContent,
} from "./routes/content";
import {
  getProductMedia,
  addProductMedia,
  deleteProductMedia,
  reorderProductMedia,
  bulkAddProductMedia,
} from "./routes/product-media";
import {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
} from "./routes/users";
import { uploadImage, deleteImage } from "./routes/upload";
import {
  getLegalArticles,
  createLegalArticle,
  updateLegalArticle,
  deleteLegalArticle,
} from "./routes/legal-articles";
import {
  securityHeaders,
  authRateLimiter,
  contactRateLimiter,
  uploadRateLimiter,
  apiGeneralLimiter,
} from "./middleware/security";

export function createServer() {
  const app = express();
  const isProd = process.env.NODE_ENV === "production";

  // Seguridad: ocultar firma y parametrizar saltos de proxy reverso (inmune a spoofing directo de X-Forwarded-For)
  app.disable("x-powered-by");
  const trustProxyHops =
    process.env.TRUST_PROXY_HOPS !== undefined
      ? Number(process.env.TRUST_PROXY_HOPS)
      : isProd
        ? 1
        : false;
  app.set("trust proxy", trustProxyHops);
  app.use(securityHeaders);

  // Lista blanca exacta de orígenes permitidos (nunca usar .includes ni comodín con credenciales)
  const allowedOrigins = new Set([
    "https://tusraices.click",
    "https://www.tusraices.click",
    "https://tusraices.com.mx",
    "https://www.tusraices.com.mx",
    ...(isProd
      ? []
      : [
          "http://localhost:8080",
          "http://127.0.0.1:8080",
          "http://localhost:5173",
          "http://127.0.0.1:5173",
        ]),
  ]);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin)) {
          return callback(null, true);
        }
        return callback(new Error("Origen bloqueado por política de seguridad CORS"));
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
    })
  );

  // Límite estricto de 64 KB por defecto; el parser de 8 MB para imágenes solo corre tras autenticar el JWT
  const defaultJsonParser = express.json({ limit: "64kb" });
  const uploadJsonParser = express.json({ limit: "8mb" });

  app.use((req, res, next) => {
    if (req.path === "/api/upload/image" && req.method === "POST") {
      return next();
    }
    return defaultJsonParser(req, res, next);
  });
  app.use(express.urlencoded({ extended: true, limit: "64kb" }));

  // Limitador general de velocidad para /api/
  app.use("/api/", apiGeneralLimiter);

  app.get("/api/ping", (_req, res) => {
    res.json({ message: "pong" });
  });

  app.get("/api/health", (_req, res) => {
    res.json({ status: "healthy", timestamp: new Date().toISOString() });
  });

  // Auth API con Rate Limiting anti-fuerza bruta
  app.post("/api/auth/login", authRateLimiter, login);
  app.post("/api/auth/signup", authRateLimiter, signup);
  app.get("/api/auth/session", getSession);

  // Upload API (Protegido por JWT, rol y rate limit antes de alojar 8 MB en memoria)
  app.post(
    "/api/upload/image",
    requireAuth,
    requireAdminOrAgent,
    uploadRateLimiter,
    uploadJsonParser,
    uploadImage
  );
  app.delete(
    "/api/upload/image",
    requireAuth,
    requireAdminOrAgent,
    uploadRateLimiter,
    deleteImage
  );

  // Products API (Lectura pública, modificación protegida)
  app.get("/api/products", getProducts);
  app.get("/api/products/:id", getProduct);
  app.post("/api/products", requireAuth, requireAdminOrAgent, createProduct);
  app.put("/api/products/:id", requireAuth, requireAdminOrAgent, updateProduct);
  app.delete("/api/products/:id", requireAuth, requireAdmin, deleteProduct);

  // Messages & Contact API
  app.post("/api/contact", contactRateLimiter, createMessage);
  app.post("/api/messages", contactRateLimiter, createMessage);
  app.get("/api/messages", requireAuth, requireAdminOrAgent, getMessages);
  app.get("/api/messages/:id", requireAuth, requireAdminOrAgent, getMessage);
  app.put("/api/messages/:id/read", requireAuth, requireAdminOrAgent, markMessageAsRead);
  app.delete("/api/messages/:id", requireAuth, requireAdmin, deleteMessage);
  app.get("/api/stats", requireAuth, requireAdminOrAgent, getStats);

  // Content API
  app.get("/api/content", getContent);
  app.get("/api/content/:id", getContentBlock);
  app.post("/api/content", requireAuth, requireAdminOrAgent, createContent);
  app.put("/api/content/:id", requireAuth, requireAdminOrAgent, updateContent);
  app.delete("/api/content/:id", requireAuth, requireAdmin, deleteContent);

  // Product Media API
  app.get("/api/products/:productId/media", getProductMedia);
  app.post("/api/products/media", requireAuth, requireAdminOrAgent, addProductMedia);
  app.post("/api/products/media/bulk", requireAuth, requireAdminOrAgent, bulkAddProductMedia);
  app.delete("/api/products/media/:mediaId", requireAuth, requireAdminOrAgent, deleteProductMedia);
  app.put("/api/products/media/reorder", requireAuth, requireAdminOrAgent, reorderProductMedia);

  // Users API (Exclusivo para administradores)
  app.get("/api/users", requireAuth, requireAdmin, getUsers);
  app.get("/api/users/:id", requireAuth, requireAdmin, getUserById);
  app.post("/api/users", requireAuth, requireAdmin, createUser);
  app.put("/api/users/:id", requireAuth, requireAdmin, updateUser);
  app.delete("/api/users/:id", requireAuth, requireAdmin, deleteUser);

  // Legal Articles API
  app.get("/api/legal-articles", getLegalArticles);
  app.post("/api/legal-articles", requireAuth, requireAdminOrAgent, createLegalArticle);
  app.put("/api/legal-articles/:id", requireAuth, requireAdminOrAgent, updateLegalArticle);
  app.delete("/api/legal-articles/:id", requireAuth, requireAdmin, deleteLegalArticle);

  // Manejador de errores CORS / JSON malformado sin exponer stacktrace
  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err?.message?.includes("CORS")) {
      return res.status(403).json({ error: "Origen no autorizado" });
    }
    if (err?.type === "entity.too.large") {
      return res.status(413).json({ error: "El tamaño de la petición excede el límite permitido" });
    }
    if (err instanceof SyntaxError && "body" in err) {
      return res.status(400).json({ error: "Formato JSON inválido" });
    }
    return res.status(500).json({ error: "Error interno del servidor" });
  });

  return app;
}
