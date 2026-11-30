import { RequestHandler } from "express";

/**
 * Encabezados HTTP de alta seguridad (Hardening)
 */
export const securityHeaders: RequestHandler = (_req, res, next) => {
  const isProd = process.env.NODE_ENV === "production";

  res.removeHeader("X-Powered-By");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader(
    "Strict-Transport-Security",
    "max-age=31536000; includeSubDomains; preload"
  );
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=()"
  );

  // En producción se prohíbe 'unsafe-inline' en script-src; en dev se permite solo para el preámbulo HMR de Vite
  const externalScripts =
    "https://*.hsforms.net https://*.hs-scripts.com https://*.hs-analytics.net https://*.hscollectedforms.net https://*.hs-banner.com https://*.usemessages.com https://cdnjs.cloudflare.com";
  const scriptSrc = isProd
    ? `script-src 'self' ${externalScripts}`
    : `script-src 'self' 'unsafe-inline' ${externalScripts}`;

  res.setHeader(
    "Content-Security-Policy",
    `default-src 'self'; object-src 'none'; ${scriptSrc}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https: blob:; connect-src 'self' https://*.supabase.co https://*.hsforms.com https://*.hubspot.com https://*.hscollectedforms.net https://open.er-api.com https://nominatim.openstreetmap.org ${isProd ? "" : "ws: http:"}; frame-ancestors 'self'; base-uri 'self'; form-action 'self';`
  );

  next();
};

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  maxTrackedIps?: number;
  keyGenerator?: (req: any) => string;
  message?: string;
}): RequestHandler {
  const ipStore = new Map<string, RateLimitRecord>();
  const maxTrackedIps = options.maxTrackedIps ?? 10000;

  const purgeExpired = (now: number) => {
    for (const [key, record] of ipStore.entries()) {
      if (now > record.resetTime) {
        ipStore.delete(key);
      }
    }
  };

  const cleanupInterval = setInterval(() => {
    purgeExpired(Date.now());
  }, options.windowMs);

  if (cleanupInterval.unref) {
    cleanupInterval.unref();
  }

  return (req, res, next) => {
    const rawIp = (req.ip || req.socket?.remoteAddress || "unknown-ip").replace(/^::ffff:/, "");
    const customSuffix = options.keyGenerator ? options.keyGenerator(req) : "";
    const key = customSuffix ? `${rawIp}:${customSuffix}` : rawIp;
    const now = Date.now();
    const record = ipStore.get(key);

    if (!record || now > record.resetTime) {
      if (ipStore.size >= maxTrackedIps) {
        purgeExpired(now);
        if (ipStore.size >= maxTrackedIps) {
          return res.status(429).json({
            error: "Servidor bajo alta demanda. Intenta nuevamente en unos minutos.",
          });
        }
      }
      ipStore.set(key, {
        count: 1,
        resetTime: now + options.windowMs,
      });
      return next();
    }

    record.count++;

    if (record.count > options.maxRequests) {
      const retryAfter = Math.ceil((record.resetTime - now) / 1000);
      res.setHeader("Retry-After", retryAfter.toString());
      return res.status(429).json({
        error: options.message || "Demasiadas peticiones. Por favor inténtalo más tarde.",
      });
    }

    next();
  };
}

export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 8,
  keyGenerator: (req) =>
    typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase().slice(0, 120) : "",
  message: "Demasiados intentos de autenticación. Intenta nuevamente en 15 minutos.",
});

export const contactRateLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 5,
  message: "Has superado el límite de mensajes permitidos. Intenta más tarde.",
});

export const uploadRateLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 25,
  message: "Has alcanzado el límite de carga de archivos. Intenta en 10 minutos.",
});

export const apiGeneralLimiter = createRateLimiter({
  windowMs: 1 * 60 * 1000,
  maxRequests: 120,
  message: "Límite de velocidad de peticiones excedido.",
});
