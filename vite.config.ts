import { defineConfig, Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { createServer } from "./server";

export default defineConfig(() => ({
  server: {
    // Seguridad de dispositivo: escuchar solo en interfaz loopback local por defecto
    host: "127.0.0.1",
    port: 8080,
    fs: {
      allow: [
        ".",
        path.resolve(__dirname),
        "./client",
        "./shared",
      ],
      deny: [".env", ".env.*", "*.{crt,pem,key,sql,zip,gz}", "**/.git/**", "server/**"],
    },
  },
  build: {
    outDir: "dist/spa",
    sourcemap: false,
  },
  plugins: [react(), expressPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./client"),
      "@shared": path.resolve(__dirname, "./shared"),
    },
  },
}));

function expressPlugin(): Plugin {
  return {
    name: "express-plugin",
    apply: "serve",
    configureServer(server) {
      const app = createServer();
      server.middlewares.use(app);
    },
  };
}
