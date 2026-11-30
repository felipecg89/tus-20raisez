import path from "path";
import { createServer } from "./index";
import * as express from "express";

const app = createServer();
const port = process.env.PORT || 3000;

// En producción, servir archivos estáticos compilados del SPA bloqueando archivos ocultos
const __dirname = import.meta.dirname;
const distPath = path.join(__dirname, "../spa");

app.use((req, res, next) => {
  if (/\.php$/i.test(req.path)) {
    return res.status(404).json({ error: "Not found" });
  }
  next();
});

app.use(express.static(distPath, { dotfiles: "deny", index: false }));

// Express 5 requiere parámetro nombrado en comodines de ruta
app.get("/{*splat}", (req, res) => {
  if (req.path.startsWith("/api/") || req.path.startsWith("/health")) {
    return res.status(404).json({ error: "API endpoint not found" });
  }

  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
  res.sendFile(path.join(distPath, "index.html"));
});

app.listen(port, () => {
  console.log(`🚀 Tus Raíces MX server running on port ${port}`);
});

process.on("SIGTERM", () => {
  process.exit(0);
});

process.on("SIGINT", () => {
  process.exit(0);
});
