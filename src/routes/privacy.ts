import { Router } from "express";
import { getRetentionDays } from "../lib/privacy";
import { escapeHtml } from "../lib/panelLayout";
import { legalPage } from "../lib/legalLayout";

export const privacyRouter = Router();

const COURIER_NAME = process.env.COURIER_NAME ?? "la empresa";
const UPDATED = "11 de noviembre de 2026";

function renderPrivacyPage(): string {
  const days = getRetentionDays();
  const contact = process.env.PRIVACY_CONTACT?.trim();
  const contactLine = contact
    ? `escribiendo a <a href="mailto:${escapeHtml(contact)}">${escapeHtml(contact)}</a> o por este mismo chat de WhatsApp`
    : "escribiendo por este mismo chat de WhatsApp";

  const body = `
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

  <h2>Más información</h2>
  <p>Las reglas de uso del asistente están en los <a href="/terminos">términos del servicio</a>.</p>`;
  return legalPage({ title: "Aviso de privacidad", courierName: COURIER_NAME, updated: UPDATED, body });
}

privacyRouter.get("/privacidad", (_req, res) => {
  res.send(renderPrivacyPage());
});
