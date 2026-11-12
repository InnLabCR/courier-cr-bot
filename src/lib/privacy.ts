export function getRetentionDays(): number {
  const n = Number(process.env.RETENTION_DAYS ?? 90);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 90;
}

export function getPublicBaseUrl(): string | undefined {
  const url = process.env.PUBLIC_BASE_URL?.trim().replace(/\/+$/, "");
  return url || undefined;
}

/** Aviso corto que se le muestra al cliente en el primer mensaje de cada conversacion. */
export function privacyNotice(opts?: { days?: number; baseUrl?: string }): string {
  const days = opts?.days ?? getRetentionDays();
  const base = opts && "baseUrl" in opts ? opts.baseUrl : getPublicBaseUrl();
  const link = base ? ` Más información y tus derechos: ${base}/privacidad` : "";
  return (
    `Aviso de privacidad: al continuar esta conversación aceptas que guardemos tu número y tus mensajes ` +
    `durante ${days} días para atenderte, y que los procesen nuestros proveedores (inteligencia artificial y WhatsApp).${link}`
  );
}

export function withPrivacyNotice(reply: string, opts?: { days?: number; baseUrl?: string }): string {
  return `${reply}\n\n${privacyNotice(opts)}`;
}
