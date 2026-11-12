import { PackageStatus } from "@prisma/client";
import { db } from "../lib/db";
import { getRetentionDays } from "../lib/privacy";
import { Sentry } from "../lib/sentry";

const DAY_MS = 24 * 60 * 60 * 1000;
const SWEEP_EVERY_MS = 6 * 60 * 60 * 1000;
export const ANONYMIZED_PHONE = "anonimizado";

export interface DeletionCounts {
  messages: number;
  sessions: number;
  escalations: number;
  surveys: number;
  packages: number;
}

export function retentionCutoff(days: number, now: Date = new Date()): Date {
  return new Date(now.getTime() - days * DAY_MS);
}

/**
 * Formas en que puede estar guardado un numero: "whatsapp:+506...", "web:..."
 * (demo) o lo que escriba el staff ("+506 8800-1001", "88001001").
 */
export function phoneVariants(input: string): string[] {
  const raw = input.trim();
  if (!raw) return [];
  if (raw.startsWith("whatsapp:") || raw.startsWith("web:")) return [raw];
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return [raw];
  const international = digits.length === 8 ? `506${digits}` : digits;
  return [`whatsapp:+${international}`];
}

async function logDeletion(reason: "RETENTION" | "REQUEST", c: DeletionCounts): Promise<void> {
  if (c.messages + c.sessions + c.escalations + c.surveys + c.packages === 0) return;
  await db.deletionLog.create({ data: { reason, ...c } });
}

/** Elimina lo que ya paso el plazo de retencion (RETENTION_DAYS, 90 por defecto). */
export async function purgeExpiredData(days = getRetentionDays(), now: Date = new Date()): Promise<DeletionCounts> {
  const cutoff = retentionCutoff(days, now);

  const messages = (await db.conversationMessage.deleteMany({ where: { createdAt: { lt: cutoff } } })).count;
  const sessions = (
    await db.conversationSession.deleteMany({ where: { lastMessageAt: { lt: cutoff }, messages: { none: {} } } })
  ).count;
  const escalations = (await db.escalation.deleteMany({ where: { createdAt: { lt: cutoff } } })).count;
  // Las encuestas se conservan como estadistica, pero sin el numero.
  const surveys = (
    await db.satisfactionSurvey.updateMany({
      where: { sentAt: { lt: cutoff }, NOT: { phone: ANONYMIZED_PHONE } },
      data: { phone: ANONYMIZED_PHONE },
    })
  ).count;
  // Los paquetes se conservan, pero sin los datos personales del destinatario.
  const packages = (
    await db.package.updateMany({
      where: {
        status: PackageStatus.DELIVERED,
        updatedAt: { lt: cutoff },
        OR: [{ recipientName: { not: null } }, { recipientPhone: { not: null } }],
      },
      data: { recipientName: null, recipientPhone: null },
    })
  ).count;

  const counts = { messages, sessions, escalations, surveys, packages };
  await logDeletion("RETENTION", counts);
  return counts;
}

/** Borra o anonimiza todo lo asociado a un numero, a pedido de su titular. */
export async function deletePersonalData(phoneInput: string): Promise<DeletionCounts> {
  const variants = phoneVariants(phoneInput);
  if (variants.length === 0) return { messages: 0, sessions: 0, escalations: 0, surveys: 0, packages: 0 };

  const messages = (await db.conversationMessage.deleteMany({ where: { phone: { in: variants } } })).count;
  const sessions = (await db.conversationSession.deleteMany({ where: { phone: { in: variants } } })).count;
  const escalations = (await db.escalation.deleteMany({ where: { phone: { in: variants } } })).count;
  const surveys = (
    await db.satisfactionSurvey.updateMany({
      where: { phone: { in: variants } },
      data: { phone: ANONYMIZED_PHONE },
    })
  ).count;
  const packages = (
    await db.package.updateMany({
      where: { recipientPhone: { in: variants } },
      data: { recipientName: null, recipientPhone: null },
    })
  ).count;

  const counts = { messages, sessions, escalations, surveys, packages };
  await logDeletion("REQUEST", counts);
  return counts;
}

/** Arranca la purga periodica por plazo de retencion (una vez al arrancar y luego cada 6 horas). */
export function startRetentionScheduler(): void {
  const run = () =>
    purgeExpiredData()
      .then((c) => {
        if (c.messages + c.sessions + c.escalations + c.surveys + c.packages > 0) {
          console.log("Purga por retencion:", c);
        }
      })
      .catch((err) => {
        console.error("Error en la purga por retencion:", err);
        Sentry.captureException(err);
      });
  setTimeout(run, 60 * 1000);
  setInterval(run, SWEEP_EVERY_MS);
}
