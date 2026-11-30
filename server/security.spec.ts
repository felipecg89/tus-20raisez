import { describe, it, expect, vi } from "vitest";
import { createRateLimiter, securityHeaders } from "./middleware/security";
import { z } from "zod";

// Validación equivalente de payload de productos para probar reglas anti-fraude y anti-XSS
const safeImageUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine(
    (val) =>
      val === "" ||
      val.startsWith("/images/") ||
      /^https:\/\/[a-zA-Z0-9.-]+(:\d+)?\//.test(val),
    "La URL de imagen debe comenzar con https:// o /images/"
  );

const priceSchema = z.coerce.number().positive().max(100_000_000);

describe("Controles de Seguridad Backend", () => {
  it("aplica cabeceras HSTS, CSP, X-Frame-Options y X-Content-Type-Options", () => {
    const headers: Record<string, string> = {};
    const req: any = {};
    const res: any = {
      removeHeader: vi.fn(),
      setHeader: (k: string, v: string) => {
        headers[k] = v;
      },
    };
    const next = vi.fn();

    securityHeaders(req, res, next);

    expect(res.removeHeader).toHaveBeenCalledWith("X-Powered-By");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["X-Frame-Options"]).toBe("SAMEORIGIN");
    expect(headers["Strict-Transport-Security"]).toContain("max-age=31536000");
    expect(headers["Content-Security-Policy"]).toContain("default-src 'self'");
    expect(headers["Content-Security-Policy"]).toContain("object-src 'none'");
    expect(next).toHaveBeenCalled();
  });

  it("impide evasión por rotación de IPs cuando la tabla de rate limit alcanza su tope", () => {
    const limiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 1,
      maxTrackedIps: 2,
    });

    const makeRes = () => {
      const res: any = {
        statusCode: 200,
        setHeader: vi.fn(),
        status(code: number) {
          this.statusCode = code;
          return this;
        },
        json: vi.fn(),
      };
      return res;
    };

    const next = vi.fn();
    const attackerA: any = { ip: "198.51.100.1", socket: {} };
    const attackerB: any = { ip: "198.51.100.2", socket: {} };
    const spoofedC: any = { ip: "198.51.100.3", socket: {} };

    limiter(attackerA, makeRes(), next);
    limiter(attackerB, makeRes(), next);

    // Tabla llena: nueva IP debe recibir 429 sin desalojar a attackerA
    const resC = makeRes();
    limiter(spoofedC, resC, next);
    expect(resC.statusCode).toBe(429);

    // attackerA sigue bloqueado
    const resARetry = makeRes();
    limiter(attackerA, resARetry, next);
    expect(resARetry.statusCode).toBe(429);
  });

  it("valida estrictamente rutas de Storage y bloquea extensiones peligrosas o traversal", () => {
    const storageRegex = /^products\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/;
    expect(storageRegex.test("products/173000_abcd1234.jpg")).toBe(true);
    expect(storageRegex.test("products/../../.env")).toBe(false);
    expect(storageRegex.test("products/xss.svg")).toBe(false);
    expect(storageRegex.test("products/shell.php.jpg")).toBe(false);
  });

  it("bloquea ráfagas de peticiones por encima del umbral y acota memoria máxima", () => {
    const limiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 2,
      maxTrackedIps: 3,
    });

    const makeRes = () => {
      const res: any = {
        statusCode: 200,
        setHeader: vi.fn(),
        status(code: number) {
          this.statusCode = code;
          return this;
        },
        json: vi.fn(),
      };
      return res;
    };

    const reqSameIp: any = { ip: "203.0.113.10", socket: {} };
    const next = vi.fn();

    limiter(reqSameIp, makeRes(), next);
    limiter(reqSameIp, makeRes(), next);
    const blockedRes = makeRes();
    limiter(reqSameIp, blockedRes, next);

    expect(next).toHaveBeenCalledTimes(2);
    expect(blockedRes.statusCode).toBe(429);
  });

  it("rechaza precios cero, negativos o excesivos y URLs javascript:", () => {
    expect(priceSchema.safeParse(0).success).toBe(false);
    expect(priceSchema.safeParse(-500).success).toBe(false);
    expect(priceSchema.safeParse(250_000_000).success).toBe(false);
    expect(priceSchema.safeParse(185_000).success).toBe(true);

    expect(safeImageUrlSchema.safeParse("javascript:alert(1)").success).toBe(false);
    expect(safeImageUrlSchema.safeParse("http://inseguro.com/foto.jpg").success).toBe(false);
    expect(safeImageUrlSchema.safeParse("https://tusraices.click/logo.png").success).toBe(true);
    expect(safeImageUrlSchema.safeParse("/images/casa-mexico-fachada.jpg").success).toBe(true);
  });
});
