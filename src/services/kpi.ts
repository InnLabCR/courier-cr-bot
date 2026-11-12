import { ConversationRole, PackageStatus } from "@prisma/client";
import { db } from "../lib/db";

const DAY_MS = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------- helpers puros

/** Inicio del periodo (null = desde siempre). */
export function periodStart(days: number | null, now: Date = new Date()): Date | null {
  return days ? new Date(now.getTime() - days * DAY_MS) : null;
}

/** Porcentaje con un decimal; null si no hay base para calcularlo. */
export function percent(part: number, total: number): number | null {
  if (total <= 0) return null;
  return Math.round((part / total) * 1000) / 10;
}

export interface AiPrices {
  inputPerMTok: number;
  outputPerMTok: number;
}

export function aiPrices(): AiPrices {
  const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d);
  // Por defecto, precios de Claude Sonnet 5.5 (US$ por millon de tokens).
  return {
    inputPerMTok: num(process.env.AI_PRICE_INPUT_PER_MTOK, 2),
    outputPerMTok: num(process.env.AI_PRICE_OUTPUT_PER_MTOK, 10),
  };
}

export interface TokenTotals {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

/** Costo estimado en US$: lectura de cache a 0.1x y escritura a 1.25x del precio de entrada. */
export function estimateAiCostUsd(t: TokenTotals, p: AiPrices): number {
  const inputCost = (t.input + t.cacheRead * 0.1 + t.cacheWrite * 1.25) * p.inputPerMTok;
  const outputCost = t.output * p.outputPerMTok;
  return (inputCost + outputCost) / 1_000_000;
}

export type QueryKind = "rastreo" | "tarifas" | "informacion" | "escalacion" | "general";

export const QUERY_LABELS: Record<QueryKind, string> = {
  rastreo: "Rastreo de paquetes",
  tarifas: "Tarifas",
  informacion: "Información general",
  escalacion: "Pasó a una persona",
  general: "Conversación general",
};

/** Tipo(s) de consulta de una respuesta, segun las herramientas que uso el bot. */
export function categorizeTools(toolsUsed: string | null | undefined): QueryKind[] {
  const names = (toolsUsed ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const kinds: QueryKind[] = [];
  if (names.includes("track_package")) kinds.push("rastreo");
  if (names.includes("get_shipping_rates")) kinds.push("tarifas");
  if (names.includes("get_general_info")) kinds.push("informacion");
  if (names.includes("escalate_to_human")) kinds.push("escalacion");
  return kinds.length ? kinds : ["general"];
}

/** Una entrega es "a tiempo" si llego a mas tardar el final del dia estimado. */
export function isOnTime(deliveredAt: Date, estimatedDelivery: Date): boolean {
  const end = new Date(estimatedDelivery);
  end.setHours(23, 59, 59, 999);
  return deliveredAt.getTime() <= end.getTime();
}

export function dayKey(d: Date): string {
  return d.toLocaleDateString("en-CA"); // YYYY-MM-DD en la zona horaria del proceso
}

// -------------------------------------------------------------- consultas a la BD

export interface Kpis {
  days: number | null;
  messagesReceived: number;
  messagesAnswered: number;
  conversations: number;
  resolvedWithoutHumanPct: number | null;
  avgLatencySec: number | null;
  tokens: TokenTotals;
  aiCostUsd: number;
  aiCostPerMessageUsd: number | null;
  cacheHitPct: number | null;
  queryCounts: { kind: QueryKind; count: number }[];
  perDay: { day: string; count: number }[];
  onTimePct: number | null;
  deliveredMeasured: number;
  nps: number | null;
  npsResponses: number;
  packagesTotal: number;
  packagesByStatus: { status: PackageStatus; count: number }[];
  escalationsOpen: number;
  escalationsTotal: number;
}

export async function computeKpis(days: number | null, now: Date = new Date()): Promise<Kpis> {
  const since = periodStart(days, now);
  const inMsgs = since ? { createdAt: { gte: since } } : {};
  const assistant = { role: ConversationRole.ASSISTANT, ...inMsgs };

  const [
    messagesReceived,
    messagesAnswered,
    sessions,
    escalationsInPeriod,
    latency,
    sums,
    toolGroups,
    recentAssistant,
    delivered,
    surveys,
    byStatus,
    packagesTotal,
    escalationsOpen,
    escalationsTotal,
  ] = await Promise.all([
    db.conversationMessage.count({ where: { role: ConversationRole.USER, ...inMsgs } }),
    db.conversationMessage.count({ where: assistant }),
    db.conversationSession.findMany({
      where: since ? { startedAt: { gte: since } } : {},
      select: { phone: true, startedAt: true, closedAt: true },
      take: 20000,
    }),
    db.escalation.findMany({
      where: since ? { createdAt: { gte: since } } : {},
      select: { phone: true, createdAt: true },
      take: 20000,
    }),
    db.conversationMessage.aggregate({ where: { ...assistant, latencyMs: { not: null } }, _avg: { latencyMs: true } }),
    db.conversationMessage.aggregate({
      where: assistant,
      _sum: { inputTokens: true, outputTokens: true, cacheReadTokens: true, cacheWriteTokens: true },
    }),
    db.conversationMessage.groupBy({ by: ["toolsUsed"], where: assistant, _count: { _all: true } }),
    db.conversationMessage.findMany({
      where: { role: ConversationRole.ASSISTANT, createdAt: { gte: new Date(now.getTime() - 14 * DAY_MS) } },
      select: { createdAt: true },
      take: 50000,
    }),
    db.package.findMany({
      where: { status: PackageStatus.DELIVERED, estimatedDelivery: { not: null } },
      select: {
        estimatedDelivery: true,
        events: { where: { status: PackageStatus.DELIVERED }, orderBy: { occurredAt: "desc" }, take: 1 },
      },
    }),
    db.satisfactionSurvey.findMany({ where: { status: "RESPONDED" }, select: { score: true } }),
    db.package.groupBy({ by: ["status"], _count: { _all: true } }),
    db.package.count(),
    db.escalation.count({ where: { status: "OPEN" } }),
    db.escalation.count(),
  ]);

  // Conversaciones que pasaron a una persona (se vincula escalacion y sesion por telefono y hora).
  const escalatedSessions = new Set<number>();
  for (const esc of escalationsInPeriod) {
    const idx = sessions.findIndex(
      (s) => s.phone === esc.phone && s.startedAt <= esc.createdAt && esc.createdAt <= (s.closedAt ?? now),
    );
    if (idx >= 0) escalatedSessions.add(idx);
  }

  const tokens: TokenTotals = {
    input: sums._sum.inputTokens ?? 0,
    output: sums._sum.outputTokens ?? 0,
    cacheRead: sums._sum.cacheReadTokens ?? 0,
    cacheWrite: sums._sum.cacheWriteTokens ?? 0,
  };
  const aiCostUsd = estimateAiCostUsd(tokens, aiPrices());
  const promptTokens = tokens.input + tokens.cacheRead + tokens.cacheWrite;

  const counts = new Map<QueryKind, number>();
  for (const g of toolGroups) {
    for (const kind of categorizeTools(g.toolsUsed)) {
      counts.set(kind, (counts.get(kind) ?? 0) + g._count._all);
    }
  }
  const queryCounts = (Object.keys(QUERY_LABELS) as QueryKind[])
    .map((kind) => ({ kind, count: counts.get(kind) ?? 0 }))
    .sort((a, b) => b.count - a.count);

  const dayCounts = new Map<string, number>();
  for (const m of recentAssistant) dayCounts.set(dayKey(m.createdAt), (dayCounts.get(dayKey(m.createdAt)) ?? 0) + 1);
  const perDay = Array.from({ length: 14 }, (_, i) => {
    const day = dayKey(new Date(now.getTime() - (13 - i) * DAY_MS));
    return { day, count: dayCounts.get(day) ?? 0 };
  });

  const measured = delivered.flatMap((p) => {
    const at = p.events[0]?.occurredAt;
    if (!at || !p.estimatedDelivery) return [];
    if (since && at < since) return [];
    return [isOnTime(at, p.estimatedDelivery)];
  });

  const scored = surveys.flatMap((s) => (s.score === null ? [] : [s.score]));

  return {
    days,
    messagesReceived,
    messagesAnswered,
    conversations: sessions.length,
    resolvedWithoutHumanPct: percent(sessions.length - escalatedSessions.size, sessions.length),
    avgLatencySec: latency._avg.latencyMs === null ? null : Math.round(latency._avg.latencyMs / 100) / 10,
    tokens,
    aiCostUsd,
    aiCostPerMessageUsd: messagesAnswered > 0 ? aiCostUsd / messagesAnswered : null,
    cacheHitPct: percent(tokens.cacheRead, promptTokens),
    queryCounts,
    perDay,
    onTimePct: percent(measured.filter(Boolean).length, measured.length),
    deliveredMeasured: measured.length,
    nps: scored.length ? Math.round((scored.reduce((a, b) => a + b, 0) / scored.length) * 10) / 10 : null,
    npsResponses: scored.length,
    packagesTotal,
    packagesByStatus: byStatus.map((r) => ({ status: r.status, count: r._count._all })),
    escalationsOpen,
    escalationsTotal,
  };
}
