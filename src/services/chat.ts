import { db } from "../lib/db";
import { processIncomingMessage } from "../lib/anthropic";
import type { DemoProfile } from "../lib/demoProfile";
import { withPrivacyNotice } from "../lib/privacy";
import { toWhatsAppFormat } from "../lib/reply";
import { getRecentHistory, saveTurn } from "./conversation";

export interface ChatAnswer {
  reply: string;
  sessionId: string;
}

/**
 * Un turno completo de conversacion (compartido por WhatsApp y por /demo):
 * arma el historial, consulta a la IA, agrega el aviso de privacidad en el
 * primer mensaje de la sesion y guarda ambos mensajes con sus metricas de
 * consumo, herramientas usadas y tiempo de respuesta.
 */
export async function answerMessage(phone: string, body: string, profile?: DemoProfile): Promise<ChatAnswer> {
  const { sessionId, history } = await getRecentHistory(phone);

  const startedAt = Date.now();
  const result = await processIncomingMessage(phone, sessionId, history, body, profile);
  const latencyMs = Date.now() - startedAt;

  let reply = toWhatsAppFormat(result.reply);
  const session = await db.conversationSession.findUnique({
    where: { id: sessionId },
    select: { privacyNoticeAt: true },
  });
  // En una demo de prospecto el aviso va fijo en la pagina (el texto del chat
  // nombraria al courier de ejemplo como responsable).
  if (!profile && !session?.privacyNoticeAt) {
    reply = withPrivacyNotice(reply);
    await db.conversationSession.update({ where: { id: sessionId }, data: { privacyNoticeAt: new Date() } });
  }

  await saveTurn(sessionId, phone, "user", body);
  await saveTurn(sessionId, phone, "assistant", reply, {
    inputTokens: result.usage.inputTokens,
    outputTokens: result.usage.outputTokens,
    cacheReadTokens: result.usage.cacheReadTokens,
    cacheWriteTokens: result.usage.cacheWriteTokens,
    toolsUsed: result.toolsUsed,
    latencyMs,
    model: result.model,
  });

  return { reply, sessionId };
}
