import "dotenv/config";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createProfileToken, demoSigningKey } from "../src/lib/demoProfile";
import { csvCell, linkMessage, parseCsv, permissionMessage, scoreProspect, toProspect, type Prospect } from "../src/lib/prospects";

// Califica la lista de prospectos y genera su demo y sus mensajes:
//   npm run prospectos -- prospectos/lista.csv "Tu nombre"
// Columnas: ver docs/prospectos-ejemplo.csv. La carpeta prospectos/ esta en
// .gitignore: nunca se sube al repositorio. Este script NO envia mensajes.

const DAYS_VALID = 14;

const [, , file = "prospectos/lista.csv", sender = "el equipo"] = process.argv;
const base = (process.env.PUBLIC_BASE_URL?.trim() || "https://courier-cr-bot.onrender.com").replace(/\/$/, "");
const key = demoSigningKey();
const expiresAt = Math.floor(Date.now() / 1000) + DAYS_VALID * 24 * 60 * 60;

const ranked = parseCsv(readFileSync(file, "utf8"))
  .map(toProspect)
  .filter((p): p is Prospect => p !== null)
  .map((p) => ({ p, ...scoreProspect(p) }))
  .sort((a, b) => b.score - a.score);

const header = ["puntaje", "nombre", "razones", "enlace_demo", "mensaje_1_permiso", "mensaje_2_enlace", "notas"];
const lines = [header.map(csvCell).join(";")];
for (const { p, score, reasons } of ranked) {
  const link = `${base}/prueba/${createProfileToken({ name: p.name, city: p.city, hours: p.hours, expiresAt }, key)}`;
  lines.push(
    [score, p.name, reasons.join(", "), link, permissionMessage(p, sender), linkMessage(p, link), p.notes ?? ""]
      .map(csvCell)
      .join(";"),
  );
  console.log(`${String(score).padStart(2)}/10  ${p.name}  ->  ${link}`);
}

mkdirSync("prospectos", { recursive: true });
writeFileSync("prospectos/resultado.csv", "\uFEFF" + lines.join("\r\n") + "\r\n");
console.log(`\n${ranked.length} prospectos en prospectos/resultado.csv (enlaces válidos ${DAYS_VALID} días).`);
