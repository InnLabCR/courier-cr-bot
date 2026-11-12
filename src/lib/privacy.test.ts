import { afterEach, describe, expect, it } from "vitest";
import { getPublicBaseUrl, getRetentionDays, privacyNotice, withPrivacyNotice } from "./privacy";

const original = { ...process.env };
afterEach(() => {
  process.env = { ...original };
});

describe("aviso de privacidad", () => {
  it("menciona el plazo de conservacion y el enlace cuando hay URL publica", () => {
    const n = privacyNotice({ days: 90, baseUrl: "https://demo.example.com" });
    expect(n).toContain("90 días");
    expect(n).toContain("https://demo.example.com/privacidad");
    expect(n).toContain("proveedores");
  });

  it("omite el enlace si no hay URL publica", () => {
    expect(privacyNotice({ days: 30, baseUrl: undefined })).not.toContain("http");
  });

  it("se agrega despues de la respuesta, separado por una linea en blanco", () => {
    const out = withPrivacyNotice("Hola", { days: 90, baseUrl: undefined });
    expect(out.startsWith("Hola\n\nAviso de privacidad:")).toBe(true);
  });
});

describe("configuracion", () => {
  it("RETENTION_DAYS usa 90 por defecto y rechaza valores invalidos", () => {
    delete process.env.RETENTION_DAYS;
    expect(getRetentionDays()).toBe(90);
    process.env.RETENTION_DAYS = "abc";
    expect(getRetentionDays()).toBe(90);
    process.env.RETENTION_DAYS = "-5";
    expect(getRetentionDays()).toBe(90);
    process.env.RETENTION_DAYS = "30";
    expect(getRetentionDays()).toBe(30);
  });

  it("PUBLIC_BASE_URL se normaliza sin la barra final", () => {
    process.env.PUBLIC_BASE_URL = "https://x.onrender.com/";
    expect(getPublicBaseUrl()).toBe("https://x.onrender.com");
    process.env.PUBLIC_BASE_URL = "  ";
    expect(getPublicBaseUrl()).toBeUndefined();
  });
});
