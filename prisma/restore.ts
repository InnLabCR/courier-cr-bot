import "dotenv/config";
import { readFileSync } from "node:fs";
import { createPrismaClient } from "../src/lib/prismaClient";

// Restaura un respaldo creado con `npm run db:backup`:
//   npm run db:restore -- backups/courier-2026-11-11.json
// Inserta cada fila con skipDuplicates: no sobrescribe ni borra lo que ya exista,
// asi que se puede correr sobre una base de datos vacia (o parcialmente perdida).
// Si el respaldo se bajo de GitHub, esta cifrado: primero se descifra (ver docs/guia-de-operacion.md).

const db = createPrismaClient();

// Orden pensado para respetar las llaves foraneas.
const TABLES = [
  ["packages", "package"],
  ["trackingEvents", "trackingEvent"],
  ["shippingRates", "shippingRate"],
  ["faqEntries", "faqEntry"],
  ["satisfactionSurveys", "satisfactionSurvey"],
  ["conversationSessions", "conversationSession"],
  ["conversationMessages", "conversationMessage"],
  ["escalations", "escalation"],
  ["deletionLogs", "deletionLog"],
] as const;

async function main() {
  const file = process.argv[2];
  if (!file) {
    console.error("Uso: npm run db:restore -- backups/courier-AAAA-MM-DD.json");
    process.exit(1);
  }
  const data = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown[]>;

  for (const [key, model] of TABLES) {
    const rows = data[key] ?? [];
    if (rows.length === 0) {
      console.log(`${key}: 0 filas`);
      continue;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await (db as any)[model].createMany({ data: rows, skipDuplicates: true });
    console.log(`${key}: ${result.count} insertadas de ${rows.length}`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
