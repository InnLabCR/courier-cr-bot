// Herramientas de solo consulta: el texto que el modelo escribe junto a ellas
// es relleno tipo "dejame revisar..." y no se le muestra al cliente.
export const LOOKUP_TOOLS = new Set(["track_package", "get_shipping_rates", "get_general_info"]);

export const FALLBACK_REPLY = "Disculpa, no pude procesar tu mensaje. Un miembro del equipo te contactara pronto.";

// Forma minima de un turno del asistente (compatible con BetaMessageParam).
export interface AssistantTurn {
  content: string | { type: string; text?: string; name?: string }[];
}

export interface BuiltReply {
  reply: string;
  toolsUsed: string[];
}

/**
 * Arma el mensaje final al cliente a partir de TODOS los turnos del asistente
 * de un intercambio (el toolRunner solo devuelve el ultimo, y se perdia el
 * texto escrito junto a una llamada a herramienta, ej. "eso no lo puedo
 * gestionar yo"). Descarta el relleno que acompana solo a consultas, y quita
 * parrafos repetidos (ej. la misma pregunta de cierre dicha dos veces).
 */
export function buildReply(turns: AssistantTurn[]): BuiltReply {
  const parts: string[] = [];
  const toolsUsed: string[] = [];

  turns.forEach((turn, index) => {
    if (typeof turn.content === "string") {
      parts.push(turn.content);
      return;
    }
    const names = turn.content.flatMap((b) => (b.type === "tool_use" && b.name ? [b.name] : []));
    toolsUsed.push(...names);
    const isLastTurn = index === turns.length - 1;
    const onlyLookups = names.length > 0 && names.every((n) => LOOKUP_TOOLS.has(n));
    if (onlyLookups && !isLastTurn) return;
    for (const block of turn.content) {
      if (block.type === "text" && block.text) parts.push(block.text);
    }
  });

  const seen = new Set<string>();
  const reply = parts
    .join("\n\n")
    .split(/\n{2,}/)
    .filter((p) => {
      const key = p.trim().toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .join("\n\n")
    .trim();

  return { reply: reply || FALLBACK_REPLY, toolsUsed };
}

/** WhatsApp marca negrita con un solo asterisco; el modelo a veces usa dos (Markdown). */
export function toWhatsAppFormat(text: string): string {
  return text.replace(/\*\*([^*\n]+?)\*\*/g, "*$1*").replace(/^#{1,4}\s+/gm, "");
}
