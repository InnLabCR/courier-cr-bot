import type { PackageStatus } from "@prisma/client";
import type { PackageSnapshot } from "./trackingProvider";

// Paquetes inventados para las demos de prospectos. Las fechas se calculan al
// momento de consultar, asi que nunca quedan vencidas ni dependen de la base.

export const DEMO_GUIDES = ["DEMO1001", "DEMO1002", "DEMO1003"] as const;

interface Sample {
  status: PackageStatus;
  description: string;
  destination: string;
  etaHours: number;
  events: Array<{ status: PackageStatus; location: string; note?: string; hoursAgo: number }>;
}

const SAMPLES: Record<(typeof DEMO_GUIDES)[number], Sample> = {
  DEMO1001: {
    status: "IN_TRANSIT",
    description: "Caja mediana",
    destination: "Heredia",
    etaHours: 26,
    events: [
      { status: "PICKED_UP", location: "Bodega principal", hoursAgo: 28 },
      { status: "IN_TRANSIT", location: "Centro de distribución", hoursAgo: 5 },
    ],
  },
  DEMO1002: {
    status: "OUT_FOR_DELIVERY",
    description: "Sobre de documentos",
    destination: "Cartago",
    etaHours: 0,
    events: [
      { status: "IN_TRANSIT", location: "Centro de distribución", hoursAgo: 9 },
      { status: "OUT_FOR_DELIVERY", location: "En camión de reparto", hoursAgo: 1 },
    ],
  },
  DEMO1003: {
    status: "CUSTOMS",
    description: "Compra en línea desde Miami",
    destination: "Alajuela",
    etaHours: 72,
    events: [
      { status: "PICKED_UP", location: "Bodega Miami", hoursAgo: 96 },
      { status: "CUSTOMS", location: "Aduana", note: "En proceso de nacionalización", hoursAgo: 20 },
    ],
  },
};

export function demoSnapshot(trackingNumber: string, carrier: string, now: Date = new Date()): PackageSnapshot | null {
  const code = trackingNumber.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  const sample = SAMPLES[code as (typeof DEMO_GUIDES)[number]];
  if (!sample) return null;
  const at = (hoursFromNow: number) => new Date(now.getTime() + hoursFromNow * 3_600_000);
  return {
    trackingNumber: code,
    status: sample.status,
    description: sample.description,
    originCity: "San José",
    destinationCity: sample.destination,
    carrier,
    estimatedDelivery: at(sample.etaHours).toISOString(),
    events: sample.events.map((e) => ({
      status: e.status,
      location: e.location,
      note: e.note ?? null,
      occurredAt: at(-e.hoursAgo).toISOString(),
    })),
  };
}
