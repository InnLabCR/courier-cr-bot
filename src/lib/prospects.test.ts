import { describe, expect, it } from "vitest";
import { createProfileToken, readProfileToken } from "./demoProfile";
import { demoSnapshot } from "./demoSamples";
import { csvCell, parseCsv, permissionMessage, scoreProspect, toProspect } from "./prospects";

const future = Math.floor(Date.now() / 1000) + 3600;

describe("enlace de demo firmado", () => {
  it("devuelve el perfil y limpia saltos de línea y caracteres raros", () => {
    const token = createProfileToken({ name: "Envíos\n<b>X</b>", hours: "8 a 17", expiresAt: future }, "clave");
    expect(readProfileToken(token, "clave")).toEqual({ name: "Envíos b X /b", city: undefined, hours: "8 a 17", expiresAt: future });
  });

  it("rechaza un enlace alterado, con otra clave o vencido", () => {
    const token = createProfileToken({ name: "A", expiresAt: future }, "clave");
    const forged = Buffer.from(JSON.stringify(["B", "", "", future])).toString("base64url") + "." + token.split(".")[1];
    expect(readProfileToken(forged, "clave")).toBeNull();
    expect(readProfileToken(token, "otra")).toBeNull();
    expect(readProfileToken(token, "clave", new Date((future + 1) * 1000))).toBeNull();
    expect(readProfileToken("basura", "clave")).toBeNull();
  });
});

describe("paquetes de ejemplo", () => {
  it("nunca quedan vencidos y usan el nombre de la empresa", () => {
    const now = new Date("2030-05-01T12:00:00Z");
    const s = demoSnapshot("demo-1001", "Mi Courier", now);
    expect(s?.carrier).toBe("Mi Courier");
    expect(new Date(s!.estimatedDelivery!).getTime()).toBeGreaterThan(now.getTime());
    expect(demoSnapshot("CR100001CR", "Mi Courier")).toBeNull();
  });
});

describe("prospectos", () => {
  it("lee CSV con punto y coma, comillas y decimales con coma", () => {
    const [row] = parseCsv('\uFEFFnombre;estrellas;notas;tiene_chat\r\n"Uno; S.A.";3,8;"dice ""hola""";no\r\n');
    expect(row).toEqual({ nombre: "Uno; S.A.", estrellas: "3,8", notas: 'dice "hola"', tiene_chat: "no" });
    expect(toProspect(row!)?.rating).toBe(3.8);
  });

  it("puntúa más alto a quien tiene quejas y no tiene chat", () => {
    const base = { name: "X", hasWebChat: true, slowReplyComplaints: 0, trackingComplaints: 0 };
    expect(scoreProspect(base).score).toBe(0);
    expect(scoreProspect({ ...base, hasWebChat: false, slowReplyComplaints: 5, trackingComplaints: 3, hours: "8-5", rating: 3 }).score).toBe(10);
  });

  it("el primer mensaje pide permiso y no incluye enlaces", () => {
    const msg = permissionMessage({ name: "X", hasWebChat: false, slowReplyComplaints: 0, trackingComplaints: 0 }, "Ana");
    expect(msg).toContain("¿Me permite");
    expect(msg).not.toContain("http");
  });

  it("neutraliza fórmulas en el CSV de salida", () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell(7)).toBe('"7"');
  });
});
