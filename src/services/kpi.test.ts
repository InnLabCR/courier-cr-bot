import { describe, expect, it, vi } from "vitest";

vi.mock("../lib/db", () => ({ db: {} }));

import { categorizeTools, dayKey, estimateAiCostUsd, isOnTime, percent, periodStart } from "./kpi";

describe("percent", () => {
  it("calcula con un decimal y devuelve null sin base", () => {
    expect(percent(1, 3)).toBe(33.3);
    expect(percent(5, 5)).toBe(100);
    expect(percent(0, 0)).toBeNull();
  });
});

describe("periodStart", () => {
  it("resta los dias al momento actual y devuelve null para 'todo'", () => {
    const now = new Date("2026-11-12T12:00:00Z");
    expect(periodStart(7, now)?.toISOString()).toBe("2026-11-05T12:00:00.000Z");
    expect(periodStart(null, now)).toBeNull();
  });
});

describe("estimateAiCostUsd", () => {
  const prices = { inputPerMTok: 2, outputPerMTok: 10 };

  it("cobra entrada y salida por millon de tokens", () => {
    expect(estimateAiCostUsd({ input: 1_000_000, output: 0, cacheRead: 0, cacheWrite: 0 }, prices)).toBeCloseTo(2);
    expect(estimateAiCostUsd({ input: 0, output: 1_000_000, cacheRead: 0, cacheWrite: 0 }, prices)).toBeCloseTo(10);
  });

  it("la lectura de cache cuesta una decima parte y la escritura 1.25 veces", () => {
    expect(estimateAiCostUsd({ input: 0, output: 0, cacheRead: 1_000_000, cacheWrite: 0 }, prices)).toBeCloseTo(0.2);
    expect(estimateAiCostUsd({ input: 0, output: 0, cacheRead: 0, cacheWrite: 1_000_000 }, prices)).toBeCloseTo(2.5);
  });
});

describe("categorizeTools", () => {
  it("clasifica por las herramientas usadas", () => {
    expect(categorizeTools("track_package")).toEqual(["rastreo"]);
    expect(categorizeTools("get_shipping_rates,get_general_info")).toEqual(["tarifas", "informacion"]);
    expect(categorizeTools("escalate_to_human")).toEqual(["escalacion"]);
  });

  it("sin herramientas es conversacion general", () => {
    expect(categorizeTools(null)).toEqual(["general"]);
    expect(categorizeTools("")).toEqual(["general"]);
  });
});

describe("isOnTime", () => {
  it("es a tiempo si llega hasta el final del dia estimado", () => {
    const estimated = new Date(2026, 10, 12, 0, 0, 0);
    expect(isOnTime(new Date(2026, 10, 12, 23, 0, 0), estimated)).toBe(true);
    expect(isOnTime(new Date(2026, 10, 11, 8, 0, 0), estimated)).toBe(true);
    expect(isOnTime(new Date(2026, 10, 13, 0, 5, 0), estimated)).toBe(false);
  });
});

describe("dayKey", () => {
  it("usa el formato AAAA-MM-DD", () => {
    expect(dayKey(new Date(2026, 10, 12, 15, 0, 0))).toBe("2026-11-12");
  });
});
