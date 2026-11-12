import { describe, expect, it } from "vitest";
import { runtimeConnectionString } from "./prismaClient";

describe("runtimeConnectionString", () => {
  it("quita pgbouncer=true y conserva el resto de la URL", () => {
    const out = runtimeConnectionString("postgresql://u:p%2B@host:6543/postgres?pgbouncer=true&sslmode=require");
    expect(out).not.toContain("pgbouncer");
    expect(out).toContain("sslmode=require");
    expect(out).toContain("p%2B");
  });

  it("falla con un mensaje claro si falta la variable", () => {
    expect(() => runtimeConnectionString(undefined)).toThrow("DATABASE_URL");
  });
});
