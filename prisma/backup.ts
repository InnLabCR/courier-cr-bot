import "dotenv/config";
import { mkdirSync, writeFileSync } from "node:fs";
import { createPrismaClient } from "../src/lib/prismaClient";

// Respaldo manual de TODAS las tablas a un archivo JSON local:
//   npm run db:backup
// Util mientras la base de datos no tenga respaldos automaticos (Supabase gratis).
// El archivo contiene datos personales (conversaciones, telefonos): guardarlo
// cifrado o en un lugar privado, y NUNCA subirlo al repositorio (backups/ esta en .gitignore).

const db = createPrismaClient();

async function main() {
  const data = {
    exportedAt: new Date().toISOString(),
    packages: await db.package.findMany(),
    trackingEvents: await db.trackingEvent.findMany(),
    shippingRates: await db.shippingRate.findMany(),
    faqEntries: await db.faqEntry.findMany(),
    satisfactionSurveys: await db.satisfactionSurvey.findMany(),
    conversationSessions: await db.conversationSession.findMany(),
    conversationMessages: await db.conversationMessage.findMany(),
    escalations: await db.escalation.findMany(),
    deletionLogs: await db.deletionLog.findMany(),
  };

  mkdirSync("backups", { recursive: true });
  const file = `backups/courier-${new Date().toISOString().slice(0, 10)}.json`;
  writeFileSync(file, JSON.stringify(data, null, 2));

  const resumen = Object.fromEntries(
    Object.entries(data)
      .filter(([, v]) => Array.isArray(v))
      .map(([k, v]) => [k, (v as unknown[]).length]),
  );
  console.log(`Respaldo guardado en ${file}`, resumen);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
