import { Router } from "express";
import { getRetentionDays } from "../lib/privacy";
import { escapeHtml } from "../lib/panelLayout";

export const privacyRouter = Router();

const COURIER_NAME = process.env.COURIER_NAME ?? "la empresa";
const UPDATED = "11 de noviembre de 2026";

function renderPrivacyPage(): string {
  const days = getRetentionDays();
  const contact = process.env.PRIVACY_CONTACT?.trim();
  const contactLine = contact
    ? `escribiendo a <a href="mailto:${escapeHtml(contact)}">${escapeHtml(contact)}</a> o por este mismo chat de WhatsApp`
    : "escribiendo por este mismo chat de WhatsApp";

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Aviso de privacidad · ${escapeHtml(COURIER_NAME)}</title>
<style>
  body { margin: 0; background: #f7f8f7; color: #1a2420; font: 16px/1.6 -apple-system, "Segoe UI", system-ui, sans-serif; }
  main { max-width: 720px; margin: 0 auto; padding: 40px 20px 80px; }
  h1 { font-size: 26px; margin: 0 0 4px; }
  h2 { font-size: 17px; margin: 28px 0 6px; }
  p, li { color: #34443d; }
  ul { padding-left: 20px; }
  .meta { color: #6b7a73; font-size: 14px; margin-bottom: 24px; }
  a { color: #1f6f5c; }
</style>
</head>
<body>
<main>
  <h1>Aviso de privacidad</h1>
  <p class="meta">Asistente virtual de ${escapeHtml(COURIER_NAME)} · Actualizado el ${UPDATED}</p>

  <h2>Quién trata tus datos</h2>
  <p>${escapeHtml(COURIER_NAME)} es el responsable de tus datos. InnLab CR opera la plataforma del asistente virtual por cuenta de ${escapeHtml(COURIER_NAME)}.</p>

  <h2>Qué datos guardamos</h2>
  <ul>
    <li>El número de teléfono desde el que nos escribes por WhatsApp.</li>
    <li>El contenido de tus mensajes y las respuestas del asistente.</li>
    <li>Si eres destinatario de un paquete: tu nombre, tu teléfono y los datos del envío.</li>
    <li>Tu respuesta a la encuesta de satisfacción, si la contestas.</li>
  </ul>
  <p>El asistente no necesita ni te pide cédula, tarjetas de pago, claves ni códigos de verificación. Por favor no los escribas en el chat.</p>

  <h2>Para qué los usamos</h2>
  <p>Para responder tus consultas, darte seguimiento a tus paquetes, pasar tu caso a una persona del equipo cuando haga falta y medir la calidad del servicio. No los usamos para enviarte publicidad.</p>

  <h2>Quiénes los procesan</h2>
  <p>Para funcionar, tus mensajes pasan por estos proveedores, algunos ubicados en Estados Unidos:</p>
  <ul>
    <li><strong>Anthropic</strong>: inteligencia artificial que redacta las respuestas.</li>
    <li><strong>Twilio y Meta (WhatsApp)</strong>: envío y recepción de mensajes.</li>
    <li><strong>Supabase</strong>: base de datos donde se guarda la información.</li>
    <li><strong>Render</strong>: alojamiento del servidor del asistente.</li>
  </ul>

  <h2>Cuánto tiempo los conservamos</h2>
  <p>Las conversaciones y tu número se eliminan automáticamente a los ${days} días. Las respuestas de las encuestas se conservan sin tu número, solo como estadística.</p>

  <h2>Tus derechos</h2>
  <p>Puedes pedir acceso a tus datos, que los corrijamos o que los eliminemos, de acuerdo con la Ley 8968 de Protección de la Persona frente al Tratamiento de sus Datos Personales. Hazlo ${contactLine}, y atenderemos tu solicitud.</p>
</main>
</body>
</html>`;
}

privacyRouter.get("/privacidad", (_req, res) => {
  res.send(renderPrivacyPage());
});
