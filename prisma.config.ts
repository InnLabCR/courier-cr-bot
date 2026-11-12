import "dotenv/config";
import { defineConfig } from "prisma/config";

// Configuracion del CLI de Prisma 7 (migrate, generate, studio).
// Las migraciones usan la conexion directa (sin pooler); si no existe, cae a DATABASE_URL.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "ts-node prisma/seed.ts",
  },
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
