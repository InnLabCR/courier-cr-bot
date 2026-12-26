import { createHmac, timingSafeEqual } from "node:crypto";

// Demo personalizada para un prospecto: los datos de la empresa viajan DENTRO
// del enlace, firmados. No se guardan en la base de datos ni en el repositorio,
// y nadie puede alterar el nombre sin invalidar la firma. El enlace vence.

export interface DemoProfile {
  name: string;
  city?: string;
  hours?: string;
  expiresAt: number; // epoch en segundos
}

/** Los textos vienen de fuentes externas (Google Maps, etc.) y terminan en el prompt: una sola linea y cortos. */
export function cleanField(value: string | undefined, max: number): string | undefined {
  const out = value
    ?.replace(/[\u0000-\u001f\u007f<>{}`]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
  return out || undefined;
}

export function demoSigningKey(): string {
  const key = process.env.DEMO_SIGNING_KEY?.trim() || process.env.ADMIN_API_KEY?.trim();
  if (!key) throw new Error("Falta DEMO_SIGNING_KEY o ADMIN_API_KEY para firmar enlaces de demo");
  return key;
}

function sign(payload: string, key: string): string {
  return createHmac("sha256", key).update(`demo-prospecto:${payload}`).digest("base64url").slice(0, 27);
}

export function createProfileToken(profile: DemoProfile, key: string): string {
  const name = cleanField(profile.name, 60);
  if (!name) throw new Error("La demo necesita el nombre de la empresa");
  const data = [name, cleanField(profile.city, 40) ?? "", cleanField(profile.hours, 120) ?? "", profile.expiresAt];
  const payload = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${payload}.${sign(payload, key)}`;
}

export function readProfileToken(token: string, key: string, now: Date = new Date()): DemoProfile | null {
  const [payload, mac, extra] = token.split(".");
  if (!payload || !mac || extra !== undefined) return null;
  const expected = Buffer.from(sign(payload, key));
  const got = Buffer.from(mac);
  if (expected.length !== got.length || !timingSafeEqual(expected, got)) return null;
  try {
    const [name, city, hours, expiresAt] = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as [
      string,
      string,
      string,
      number,
    ];
    if (!name || typeof expiresAt !== "number" || expiresAt * 1000 < now.getTime()) return null;
    return { name, city: city || undefined, hours: hours || undefined, expiresAt };
  } catch {
    return null;
  }
}

export function profileSlug(name: string): string {
  return (
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 24) || "empresa"
  );
}
