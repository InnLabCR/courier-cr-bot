// Califica empresas candidatas a partir de lo que una persona observo (ficha de
// Google, sitio web, redes) y redacta el primer contacto. No envia nada.

export interface Prospect {
  name: string;
  city?: string;
  hours?: string;
  website?: string;
  hasWebChat: boolean;
  rating?: number;
  slowReplyComplaints: number; // cuantas resenas recientes se quejan de que no contestan (contadas a mano)
  trackingComplaints: number; // cuantas preguntan o reclaman por el estado de un paquete
  notes?: string;
}

export interface Score {
  score: number; // 0 a 10
  reasons: string[];
}

export function scoreProspect(p: Prospect): Score {
  let score = 0;
  const reasons: string[] = [];
  const add = (points: number, reason: string) => {
    score += points;
    reasons.push(`${reason} (+${points})`);
  };
  if (p.slowReplyComplaints > 0) add(Math.min(4, p.slowReplyComplaints * 2), "reseñas: no contestan");
  if (p.trackingComplaints > 0) add(Math.min(2, p.trackingComplaints), "reseñas: estado del paquete");
  if (!p.hasWebChat) add(2, "sin chat ni respuesta automática visible");
  if (p.hours) add(1, "atiende en horario limitado");
  if (p.rating !== undefined && p.rating < 4.2) add(1, `calificación ${p.rating}`);
  return { score: Math.min(10, score), reasons };
}

export function permissionMessage(p: Prospect, sender: string): string {
  return (
    `Hola, le saluda ${sender} de InnLab CR. Preparamos una demostración de un asistente de WhatsApp pensado para ${p.name}: ` +
    `responde a cualquier hora dónde va un paquete, tarifas y horarios, y pasa a su equipo lo que no puede resolver. ` +
    `¿Me permite enviarle el enlace para que lo pruebe? Si no le interesa, con un "no" es suficiente.`
  );
}

export function linkMessage(p: Prospect, link: string): string {
  return `¡Gracias! Esta es la demostración de ${p.name} (datos de ejemplo): ${link}\nPruebe con la guía DEMO1001. ¿Qué le parece?`;
}

// ------------------------------------------------------------------ CSV

/** CSV sencillo con comillas dobles; acepta coma o punto y coma (Excel en español). */
export function parseCsv(text: string): Array<Record<string, string>> {
  const clean = text.replace(/^\uFEFF/, "");
  const firstLine = clean.slice(0, clean.indexOf("\n") + 1 || clean.length);
  const sep = firstLine.split(";").length > firstLine.split(",").length ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  const [header, ...data] = rows.filter((r) => r.some((v) => v.trim() !== ""));
  if (!header) return [];
  return data.map((r) => Object.fromEntries(header.map((h, i) => [h.trim().toLowerCase(), (r[i] ?? "").trim()])));
}

export function toProspect(row: Record<string, string>): Prospect | null {
  if (!row.nombre) return null;
  const num = (v?: string) => {
    const n = Number((v ?? "").replace(",", "."));
    return v && Number.isFinite(n) ? n : undefined;
  };
  return {
    name: row.nombre,
    city: row.ciudad || undefined,
    hours: row.horario || undefined,
    website: row.sitio_web || undefined,
    hasWebChat: /^(si|sí|s|yes|1)$/i.test(row.tiene_chat ?? ""),
    rating: num(row.estrellas),
    slowReplyComplaints: num(row.quejas_no_contestan) ?? 0,
    trackingComplaints: num(row.quejas_paquete) ?? 0,
    notes: row.notas || undefined,
  };
}

/** Celda para el CSV de salida. El apostrofo evita que Excel ejecute formulas que vengan en los datos. */
export function csvCell(value: string | number): string {
  let v = String(value);
  if (typeof value === "string" && /^[=+\-@]/.test(v)) v = `'${v}`;
  return `"${v.replace(/"/g, '""')}"`;
}
