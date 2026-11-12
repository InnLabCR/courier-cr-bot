import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

// Prisma 7 exige un adaptador de base de datos. Usa la conexion normal (pooled, DATABASE_URL).
// El parametro ?pgbouncer=true de Prisma 6 no aplica a este driver: se quita de la URL.
export function runtimeConnectionString(raw: string | undefined): string {
  if (!raw) throw new Error("Falta DATABASE_URL");
  const url = new URL(raw);
  url.searchParams.delete("pgbouncer");
  return url.toString();
}

export function createPrismaClient(): PrismaClient {
  const adapter = new PrismaPg({ connectionString: runtimeConnectionString(process.env.DATABASE_URL) });
  return new PrismaClient({ adapter });
}
