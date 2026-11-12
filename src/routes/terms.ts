import { Router } from "express";
import { escapeHtml } from "../lib/panelLayout";
import { legalPage } from "../lib/legalLayout";

export const termsRouter = Router();

const COURIER_NAME = process.env.COURIER_NAME ?? "la empresa";
const UPDATED = "11 de noviembre de 2026";

// Texto base de los terminos de uso. Es un borrador tecnico: ANTES DE VENDER debe
// revisarlo una persona con asesoria legal (junto con /privacidad).
export function renderTermsPage(courierName: string = COURIER_NAME): string {
  const name = escapeHtml(courierName);
  const body = `
  <h2>Qué es este servicio</h2>
  <p>El asistente virtual de ${name} atiende por WhatsApp consultas sobre el rastreo de paquetes, las tarifas de envío y la información general de la empresa. ${name} presta el servicio y InnLab CR opera la plataforma por su cuenta.</p>

  <h2>Es una inteligencia artificial</h2>
  <p>Las respuestas las redacta un sistema de inteligencia artificial a partir de la información de ${name}. Puede equivocarse. La información de rastreo y las fechas de entrega son referenciales y se actualizan según el sistema de la empresa. Para reclamos, daños, pérdidas o trámites que el asistente no puede resolver, te pasará con una persona del equipo.</p>

  <h2>Uso permitido</h2>
  <ul>
    <li>Usa el asistente solo para consultas relacionadas con los servicios de ${name}.</li>
    <li>No escribas cédula, números de tarjeta, claves ni códigos de verificación: el asistente no los necesita.</li>
    <li>No uses el servicio para enviar contenido ilegal, ofensivo o que intente dañar o saturar el sistema.</li>
  </ul>
  <p>Podemos limitar o bloquear el acceso a quien incumpla estas reglas.</p>

  <h2>Disponibilidad</h2>
  <p>Hacemos lo posible por mantener el servicio disponible, pero no garantizamos que funcione sin interrupciones. Puede detenerse por mantenimiento o por fallas de proveedores externos, como WhatsApp o la plataforma de hosting. Si el asistente no responde, comunícate directamente con ${name}.</p>

  <h2>Responsabilidad</h2>
  <p>El asistente es una ayuda informativa. ${name} y InnLab CR no responden por decisiones tomadas únicamente con base en una respuesta del asistente, en la medida que lo permita la ley. Esto no limita los derechos que tienes como consumidor según la legislación de Costa Rica.</p>

  <h2>Tus datos</h2>
  <p>El tratamiento de tus datos personales se explica en el <a href="/privacidad">aviso de privacidad</a>.</p>

  <h2>Cambios y ley aplicable</h2>
  <p>Podemos actualizar estos términos; la versión vigente es la publicada en esta página, con su fecha de actualización. Se rigen por las leyes de la República de Costa Rica.</p>`;
  return legalPage({ title: "Términos del servicio", courierName, updated: UPDATED, body });
}

termsRouter.get("/terminos", (_req, res) => {
  res.send(renderTermsPage());
});
