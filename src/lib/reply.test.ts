import { describe, expect, it } from "vitest";
import { buildReply, FALLBACK_REPLY, toWhatsAppFormat } from "./reply";

const text = (t: string) => ({ type: "text", text: t });
const tool = (name: string) => ({ type: "tool_use", name });

describe("buildReply", () => {
  it("descarta el relleno previo a una consulta y deja solo la respuesta final", () => {
    const { reply, toolsUsed } = buildReply([
      { content: [text("Déjame revisar el estado de tu paquete."), tool("track_package")] },
      { content: [text("Tu paquete va en tránsito.")] },
    ]);
    expect(reply).toBe("Tu paquete va en tránsito.");
    expect(toolsUsed).toEqual(["track_package"]);
  });

  it("conserva el texto que acompana a escalate_to_human (es el mensaje real al cliente)", () => {
    const { reply } = buildReply([
      { content: [text("Eso no lo puedo gestionar yo, pero ya te conecto con un asesor."), tool("escalate_to_human")] },
      { content: [text("¿Hay algo más en lo que pueda ayudarte?")] },
    ]);
    expect(reply).toContain("Eso no lo puedo gestionar yo");
    expect(reply).toContain("¿Hay algo más en lo que pueda ayudarte?");
  });

  it("conserva la despedida que acompana a end_conversation", () => {
    const { reply } = buildReply([
      { content: [text("¡Con gusto! Que tengas un excelente día."), tool("end_conversation")] },
      { content: [text("👋")] },
    ]);
    expect(reply).toContain("excelente día");
  });

  it("elimina parrafos repetidos (misma pregunta de cierre antes y despues de una herramienta)", () => {
    const { reply } = buildReply([
      { content: [text("Ya lo ubiqué.\n\n¿Te puedo ayudar con algo más?"), tool("resolve_own_escalation")] },
      { content: [text("¿Te puedo ayudar con algo más?")] },
    ]);
    expect(reply.match(/¿Te puedo ayudar con algo más\?/g)).toHaveLength(1);
  });

  it("junta las herramientas usadas de todos los turnos", () => {
    const { toolsUsed } = buildReply([
      { content: [tool("track_package"), tool("get_shipping_rates")] },
      { content: [text("Listo.")] },
    ]);
    expect(toolsUsed).toEqual(["track_package", "get_shipping_rates"]);
  });

  it("acepta un turno cuyo contenido es texto plano", () => {
    expect(buildReply([{ content: "Hola" }]).reply).toBe("Hola");
  });

  it("devuelve el mensaje de respaldo si no hay texto", () => {
    expect(buildReply([{ content: [tool("track_package")] }]).reply).toBe(FALLBACK_REPLY);
    expect(buildReply([]).reply).toBe(FALLBACK_REPLY);
  });
});

describe("toWhatsAppFormat", () => {
  it("convierte negritas y quita encabezados de Markdown", () => {
    expect(toWhatsAppFormat("## Envio\n**Horario:** de 8 a 17 y *ya* esta")).toBe("Envio\n*Horario:* de 8 a 17 y *ya* esta");
  });
});
