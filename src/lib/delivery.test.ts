import { describe, expect, it } from "vitest";
import { describeEstimatedDelivery } from "./delivery";

const timeZone = "America/Costa_Rica";
const now = new Date("2026-11-25T20:00:00-06:00");
const describeEta = (eta: string, delivered = false) =>
  describeEstimatedDelivery({ estimatedDelivery: new Date(eta), delivered, now, timeZone });

describe("describeEstimatedDelivery", () => {
  it("avisa que la fecha ya vencio y cuantos dias hace", () => {
    const out = describeEta("2026-11-12T12:00:00-06:00");
    expect(out).toContain("FECHA VENCIDA");
    expect(out).toContain("hace 13 dias");
    expect(out).toContain("escalate_to_human");
  });

  it("usa singular cuando vencio ayer", () => {
    expect(describeEta("2026-11-24T23:59:00-06:00")).toContain("hace 1 dia;");
  });

  it("si es para hoy no la marca vencida aunque la hora ya haya pasado", () => {
    const out = describeEta("2026-11-25T00:00:00-06:00");
    expect(out).toContain("Entrega estimada: hoy");
    expect(out).not.toContain("VENCIDA");
  });

  it("compara por dia de Costa Rica, no por dia UTC", () => {
    // 25-nov 22:00 en Costa Rica ya es 26-nov en UTC: sigue siendo "hoy"
    expect(describeEta("2026-11-26T04:00:00Z")).toContain("hoy");
  });

  it("muestra una fecha futura como estimada", () => {
    const out = describeEta("2026-11-27T12:00:00-06:00");
    expect(out).toContain("Entrega estimada:");
    expect(out).toContain("27/11");
    expect(out).not.toContain("VENCIDA");
  });

  it("no dice nada si ya se entrego o no hay fecha", () => {
    expect(describeEta("2026-11-12T12:00:00-06:00", true)).toBeNull();
    expect(describeEstimatedDelivery({ estimatedDelivery: null, delivered: false, now })).toBeNull();
  });
});
