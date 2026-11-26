// Describe la fecha estimada de entrega de un paquete respecto a HOY, para que el
// bot nunca presente como futura una fecha que ya paso. Se compara por dia
// calendario en la zona horaria del courier (no por hora).

const DEFAULT_TZ = "America/Costa_Rica";

function dayNumber(d: Date, timeZone: string): number {
  // en-CA formatea como YYYY-MM-DD
  const key = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return Date.parse(`${key}T00:00:00Z`) / (24 * 60 * 60 * 1000);
}

function longDate(d: Date, timeZone: string): string {
  return d.toLocaleDateString("es-CR", { timeZone, weekday: "long", day: "2-digit", month: "2-digit" });
}

export function describeEstimatedDelivery(opts: {
  estimatedDelivery: Date | null | undefined;
  delivered: boolean;
  now?: Date;
  timeZone?: string;
}): string | null {
  const { estimatedDelivery, delivered } = opts;
  // Si ya se entrego, la estimacion no aporta: manda el evento de entrega.
  if (!estimatedDelivery || delivered) return null;

  const now = opts.now ?? new Date();
  const timeZone = opts.timeZone || process.env.TZ || DEFAULT_TZ;
  const eta = new Date(estimatedDelivery);
  const daysLate = dayNumber(now, timeZone) - dayNumber(eta, timeZone);
  const today = longDate(now, timeZone);

  if (daysLate > 0) {
    const ago = daysLate === 1 ? "hace 1 dia" : `hace ${daysLate} dias`;
    return (
      `ATENCION - FECHA VENCIDA: la entrega estimada era el ${longDate(eta, timeZone)} (${ago}; hoy es ${today}) ` +
      `y el paquete todavia NO figura como entregado. Dile al cliente claramente que esa fecha ya paso; ` +
      `no la presentes como futura ni inventes una nueva. Ofrece conectarlo con un asesor para revisar el atraso ` +
      `(usa escalate_to_human si lo acepta o lo pide).`
    );
  }
  if (daysLate === 0) return `Entrega estimada: hoy, ${today}`;
  return `Entrega estimada: ${longDate(eta, timeZone)} (hoy es ${today})`;
}
