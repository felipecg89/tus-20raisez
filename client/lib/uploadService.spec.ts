import { describe, it, expect } from "vitest";
import { validateImageFile, formatBytes, MAX_ORIGINAL_IMAGE_BYTES } from "./uploadService";

function makeFakeFile(bytes: number[], name: string, type = "image/jpeg"): File {
  const arr = new Uint8Array(bytes);
  return new File([arr], name, { type });
}

describe("uploadService — Seguridad Magic Bytes y límites", () => {
  it("acepta una firma binaria JPEG válida", async () => {
    const jpeg = makeFakeFile(
      [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01],
      "fachada.jpg",
      "image/jpeg"
    );
    const res = await validateImageFile(jpeg);
    expect(res.valid).toBe(true);
    expect(res.detectedMime).toBe("image/jpeg");
    expect(res.detectedExt).toBe("jpg");
  });

  it("acepta una firma binaria PNG válida (8 bytes completos)", async () => {
    const png = makeFakeFile(
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d],
      "plano.png",
      "image/png"
    );
    const res = await validateImageFile(png);
    expect(res.valid).toBe(true);
    expect(res.detectedMime).toBe("image/png");
    expect(res.detectedExt).toBe("png");
  });

  it("acepta una firma binaria WebP válida (RIFF....WEBP)", async () => {
    const webp = makeFakeFile(
      [0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50],
      "sala.webp",
      "image/webp"
    );
    const res = await validateImageFile(webp);
    expect(res.valid).toBe(true);
    expect(res.detectedMime).toBe("image/webp");
    expect(res.detectedExt).toBe("webp");
  });

  it("bloquea un script PHP disfrazado con extensión .jpg y MIME image/jpeg", async () => {
    const phpPayload = Array.from(new TextEncoder().encode("<?php system($_GET['c']); ?>"));
    const fakeJpg = makeFakeFile(phpPayload, "shell.jpg", "image/jpeg");
    const res = await validateImageFile(fakeJpg);
    expect(res.valid).toBe(false);
    expect(res.error).toContain("bloqueado");
  });

  it("bloquea un archivo SVG/XSS disfrazado de PNG", async () => {
    const svgPayload = Array.from(new TextEncoder().encode("<svg onload=alert(1)></svg>"));
    const fakePng = makeFakeFile(svgPayload, "xss.png", "image/png");
    const res = await validateImageFile(fakePng);
    expect(res.valid).toBe(false);
  });

  it("bloquea archivos vacíos (0 bytes)", async () => {
    const empty = makeFakeFile([], "vacio.jpg", "image/jpeg");
    const res = await validateImageFile(empty);
    expect(res.valid).toBe(false);
  });

  it("bloquea archivos originales mayores a 20 MB", async () => {
    const bigFile = new File([new Uint8Array(16)], "enorme.jpg", { type: "image/jpeg" });
    Object.defineProperty(bigFile, "size", { value: MAX_ORIGINAL_IMAGE_BYTES + 1 });
    const res = await validateImageFile(bigFile);
    expect(res.valid).toBe(false);
    expect(res.error).toContain("20 MB");
  });

  it("formatea pesos de archivo correctamente", () => {
    expect(formatBytes(0)).toBe("0 KB");
    expect(formatBytes(250 * 1024)).toBe("250 KB");
    expect(formatBytes(2.5 * 1024 * 1024)).toBe("2.50 MB");
  });
});
