import { Router } from "express";
import rateLimit from "express-rate-limit";
import { timingSafeEqual } from "node:crypto";
import { answerMessage } from "../services/chat";
import { demoSigningKey, profileSlug, readProfileToken, type DemoProfile } from "../lib/demoProfile";
import { DEMO_GUIDES } from "../lib/demoSamples";

export const webchatRouter = Router();

const COURIER_NAME = process.env.COURIER_NAME ?? "Courier CR";

// Cada visitante de la demo es su propia "conversacion" identificada por un id
// aleatorio generado en el navegador (guardado en localStorage) -- se prefija
// con "web:" para que nunca pueda confundirse con un numero real de WhatsApp
// en el resto del sistema (notificaciones, encuestas NPS, etc. solo actuan
// sobre numeros que empiezan con "whatsapp:").
function toDemoPhone(visitorId: string): string {
  const clean = visitorId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40);
  return `web:${clean || "anonimo"}`;
}

// Acceso opcional: si DEMO_ACCESS_KEY esta definida, la demo solo abre con el
// enlace /demo?k=<clave> (que deja una cookie firmada de 7 dias); sin ella
// sigue siendo publica. Se compara en tiempo constante.
function sameKey(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

webchatRouter.use("/demo", (req, res, next) => {
  const key = process.env.DEMO_ACCESS_KEY?.trim();
  if (!key) {
    next();
    return;
  }
  const provided = typeof req.query.k === "string" ? req.query.k : undefined;
  if (provided && sameKey(provided, key)) {
    res.cookie("demo_access", "ok", {
      signed: true,
      httpOnly: true,
      sameSite: "lax",
      secure: req.secure,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    if (req.method === "GET" && req.path === "/") {
      res.redirect("/demo");
      return;
    }
    next();
    return;
  }
  if (req.signedCookies?.demo_access === "ok") {
    next();
    return;
  }
  res
    .status(401)
    .type("html")
    .send(
      `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Acceso restringido</title><body style="font:16px system-ui;max-width:420px;margin:15vh auto;padding:0 20px;color:#1a2420"><h1 style="font-size:20px">Acceso restringido</h1><p>Esta demostración requiere el enlace completo que te compartió el equipo de ${COURIER_NAME}.</p></body>`,
    );
});

// Este endpoint es publico por defecto (pensado para compartirselo al cliente
// sin friccion de login) y cada mensaje cuesta tokens de Claude -- se limita
// para evitar abuso, no para uso normal de una demo.
const messageLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Demasiados mensajes en poco tiempo. Espera unos minutos e intenta de nuevo." },
});

webchatRouter.post("/demo/api/message", messageLimiter, async (req, res) => {
  const { visitorId, message } = req.body as { visitorId?: string; message?: string };
  const body = message?.trim();

  if (!visitorId || !body) {
    res.status(400).json({ error: "Falta visitorId o message" });
    return;
  }

  const phone = toDemoPhone(visitorId);

  try {
    const { reply } = await answerMessage(phone, body);

    res.json({ reply });
  } catch (err) {
    console.error("Error procesando mensaje de la demo web:", err);
    res.status(500).json({
      reply: "Tuvimos un problema tecnico procesando tu mensaje. Intenta de nuevo en un momento.",
    });
  }
});

webchatRouter.get("/demo", (_req, res) => {
  res.send(renderDemoPage(defaultDemo()));
});

// ---------------------------------------------------------------- demo por prospecto
// /prueba/<token>: la misma demo con el nombre y horario de una empresa. No pide
// la clave general: el enlace firmado ES el acceso, y vence.

// Tope de mensajes por enlace y por dia, para acotar el gasto si alguien lo difunde.
// Vive en memoria: se reinicia con el servidor.
const DAILY_LIMIT_PER_LINK = 60;
const usage = new Map<string, { day: string; count: number }>();

function overDailyLimit(token: string): boolean {
  const day = new Date().toISOString().slice(0, 10);
  const entry = usage.get(token);
  if (!entry || entry.day !== day) {
    usage.set(token, { day, count: 1 });
    return false;
  }
  entry.count += 1;
  return entry.count > DAILY_LIMIT_PER_LINK;
}

function profileFrom(token: string): DemoProfile | null {
  return readProfileToken(token, demoSigningKey());
}

const EXPIRED_PAGE = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Enlace no disponible</title><body style="font:16px system-ui;max-width:420px;margin:15vh auto;padding:0 20px;color:#1a2420"><h1 style="font-size:20px">Este enlace ya no está disponible</h1><p>La demostración venció o la dirección está incompleta. Pide un enlace nuevo a InnLab CR.</p></body>`;

webchatRouter.get("/prueba/:token", (req, res) => {
  const token = String(req.params.token);
  const profile = profileFrom(token);
  res.set("X-Robots-Tag", "noindex, nofollow");
  if (!profile) {
    res.status(404).type("html").send(EXPIRED_PAGE);
    return;
  }
  res.send(renderDemoPage(prospectDemo(profile, token)));
});

webchatRouter.post("/prueba/:token/mensaje", messageLimiter, async (req, res) => {
  const token = String(req.params.token);
  const profile = profileFrom(token);
  const { visitorId, message } = req.body as { visitorId?: string; message?: string };
  const body = message?.trim().slice(0, 600);

  if (!profile) {
    res.status(404).json({ reply: "Este enlace de demostración ya venció." });
    return;
  }
  if (!visitorId || !body) {
    res.status(400).json({ error: "Falta visitorId o message" });
    return;
  }
  if (overDailyLimit(token)) {
    res.status(429).json({ reply: "Esta demostración llegó al máximo de mensajes de hoy. Mañana puede seguir probando." });
    return;
  }

  // El nombre de la empresa queda en el identificador: en el panel se ve quien la probo.
  const phone = toDemoPhone(`prueba-${profileSlug(profile.name)}-${visitorId.slice(-8)}`);
  try {
    const { reply } = await answerMessage(phone, body, profile);
    res.json({ reply });
  } catch (err) {
    console.error("Error en la demo de prospecto:", err);
    res.status(500).json({ reply: "Tuvimos un problema técnico. Intente de nuevo en un momento." });
  }
});

interface DemoView {
  name: string;
  endpoint: string;
  storageKey: string;
  greeting: string;
  disclaimerHtml: string;
}

function defaultDemo(): DemoView {
  return {
    name: COURIER_NAME,
    endpoint: "/demo/api/message",
    storageKey: "courier_demo_visitor_id",
    greeting: `¡Hola! 👋 Bienvenido/a a ${COURIER_NAME}. ¿En qué puedo ayudarte? Puedo darte seguimiento a un paquete o resolver dudas sobre tarifas, cobertura y más.`,
    disclaimerHtml:
      '<b>Esto es una simulación</b> para probar el bot sin necesitar WhatsApp real. Habla directo con la misma inteligencia artificial que usará el número de WhatsApp cuando esté conectado. <a href="/privacidad" target="_blank" rel="noopener">Aviso de privacidad</a> · <a href="/terminos" target="_blank" rel="noopener">Términos</a>.',
  };
}

function prospectDemo(profile: DemoProfile, token: string): DemoView {
  const name = escapeHtml(profile.name);
  return {
    name: profile.name,
    endpoint: `/prueba/${encodeURIComponent(token)}/mensaje`,
    storageKey: `demo_${profileSlug(profile.name)}`,
    greeting: `¡Hola! 👋 Soy el asistente de demostración de ${profile.name}. Puede probar preguntando por la guía ${DEMO_GUIDES[0]}, por tarifas o por el horario.`,
    disclaimerHtml: `<b>Demostración preparada por InnLab CR</b> para mostrar cómo funcionaría un asistente en ${name}. No es un canal oficial de ${name}; los paquetes y tarifas son inventados. No escriba datos personales reales: InnLab CR puede ver esta conversación y la elimina a los 90 días.`,
  };
}

/** Texto seguro para incrustarlo dentro de <script>. */
function jsString(value: string): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function renderDemoPage(view: DemoView): string {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(view.name)} · Demo de WhatsApp</title>
<meta name="robots" content="noindex, nofollow" />
<style>
  :root {
    --wa-header: #075e54;
    --wa-header-dark: #054c44;
    --wa-bg: #e5ddd5;
    --wa-in: #ffffff;
    --wa-out: #dcf8c6;
    --wa-ink: #111b21;
    --wa-ink-muted: #667781;
    --wa-accent: #25d366;
    --page-bg: #f0f2f5;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --wa-header: #1f2c34;
      --wa-header-dark: #182228;
      --wa-bg: #0b141a;
      --wa-in: #202c33;
      --wa-out: #005c4b;
      --wa-ink: #e9edef;
      --wa-ink-muted: #8696a0;
      --page-bg: #111b21;
    }
  }
  * { box-sizing: border-box; }
  html, body {
    height: 100%;
    margin: 0;
    background: var(--page-bg);
    font-family: -apple-system, "Segoe UI", Helvetica, Arial, sans-serif;
  }
  .page {
    min-height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 24px 12px;
    gap: 14px;
  }
  .disclaimer {
    max-width: 420px;
    text-align: center;
    font-size: 12.5px;
    color: var(--wa-ink-muted);
    line-height: 1.5;
  }
  .disclaimer b { color: var(--wa-ink); }
  .phone {
    width: 100%;
    max-width: 420px;
    height: min(760px, 88vh);
    background: var(--wa-bg);
    border-radius: 18px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    box-shadow: 0 10px 40px rgba(0,0,0,0.25);
    border: 1px solid rgba(0,0,0,0.08);
  }
  .header {
    background: var(--wa-header);
    color: white;
    padding: 14px 16px;
    display: flex;
    align-items: center;
    gap: 12px;
    flex-shrink: 0;
  }
  .avatar {
    width: 38px;
    height: 38px;
    border-radius: 50%;
    background: var(--wa-accent);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 18px;
    flex-shrink: 0;
  }
  .header .who { display: flex; flex-direction: column; line-height: 1.25; }
  .header .name { font-weight: 600; font-size: 15.5px; }
  .header .status { font-size: 12px; color: rgba(255,255,255,0.75); }
  .header .status.typing { color: rgba(255,255,255,0.95); }

  .thread {
    flex: 1;
    overflow-y: auto;
    padding: 14px 10px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .day-chip {
    align-self: center;
    background: rgba(0,0,0,0.08);
    color: var(--wa-ink-muted);
    font-size: 12px;
    padding: 4px 10px;
    border-radius: 8px;
    margin: 8px 0 14px;
  }
  .bubble-row { display: flex; margin: 2px 6px; }
  .bubble-row.in { justify-content: flex-start; }
  .bubble-row.out { justify-content: flex-end; }
  .bubble {
    max-width: 78%;
    padding: 7px 9px 6px 10px;
    border-radius: 8px;
    font-size: 14.3px;
    line-height: 1.4;
    white-space: pre-wrap;
    word-break: break-word;
    box-shadow: 0 1px 0.5px rgba(0,0,0,0.13);
    position: relative;
  }
  .bubble-row.in .bubble { background: var(--wa-in); color: var(--wa-ink); border-top-left-radius: 2px; }
  .bubble-row.out .bubble { background: var(--wa-out); color: var(--wa-ink); border-top-right-radius: 2px; }
  .bubble .time {
    display: block;
    text-align: right;
    font-size: 10.5px;
    color: var(--wa-ink-muted);
    margin-top: 3px;
    margin-left: 10px;
    float: right;
  }
  .bubble .txt { display: block; }

  .typing-row { display: flex; margin: 2px 6px; }
  .typing-bubble {
    background: var(--wa-in);
    border-radius: 8px;
    border-top-left-radius: 2px;
    padding: 10px 14px;
    display: flex;
    gap: 4px;
    box-shadow: 0 1px 0.5px rgba(0,0,0,0.13);
  }
  .typing-bubble span {
    width: 6px; height: 6px; border-radius: 50%;
    background: var(--wa-ink-muted);
    opacity: 0.5;
    animation: bounce 1.2s infinite;
  }
  .typing-bubble span:nth-child(2) { animation-delay: 0.15s; }
  .typing-bubble span:nth-child(3) { animation-delay: 0.3s; }
  @keyframes bounce {
    0%, 60%, 100% { transform: translateY(0); opacity: 0.5; }
    30% { transform: translateY(-4px); opacity: 1; }
  }
  @media (prefers-reduced-motion: reduce) {
    .typing-bubble span { animation: none; opacity: 0.8; }
  }

  .composer {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px;
    background: var(--page-bg);
    flex-shrink: 0;
  }
  .composer input {
    flex: 1;
    border: none;
    outline: none;
    border-radius: 22px;
    padding: 11px 16px;
    font-size: 14.5px;
    background: var(--wa-in);
    color: var(--wa-ink);
  }
  .composer button {
    width: 42px;
    height: 42px;
    border-radius: 50%;
    border: none;
    background: var(--wa-accent);
    color: white;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
  }
  .composer button:disabled { opacity: 0.5; cursor: default; }
  .composer button svg { width: 19px; height: 19px; }
</style>
</head>
<body>
  <div class="page">
    <div class="phone">
      <div class="header">
        <div class="avatar">📦</div>
        <div class="who">
          <span class="name">${escapeHtml(view.name)}</span>
          <span class="status" id="status">en línea</span>
        </div>
      </div>
      <div class="thread" id="thread">
        <div class="day-chip">Hoy</div>
      </div>
      <div class="composer">
        <input id="input" type="text" placeholder="Escribe un mensaje" autocomplete="off" />
        <button id="send" aria-label="Enviar">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 21l21-9L2 3v7l15 2-15 2z"/></svg>
        </button>
      </div>
    </div>
    <p class="disclaimer">${view.disclaimerHtml}</p>
  </div>

<script>
(function () {
  const thread = document.getElementById("thread");
  const input = document.getElementById("input");
  const sendBtn = document.getElementById("send");
  const status = document.getElementById("status");

  const VISITOR_KEY = ${jsString(view.storageKey)};
  let visitorId = localStorage.getItem(VISITOR_KEY);
  if (!visitorId) {
    visitorId = "demo-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    localStorage.setItem(VISITOR_KEY, visitorId);
  }

  function timeNow() {
    return new Date().toLocaleTimeString("es-CR", { hour: "2-digit", minute: "2-digit" });
  }

  function addBubble(text, who) {
    const row = document.createElement("div");
    row.className = "bubble-row " + (who === "user" ? "out" : "in");
    const bubble = document.createElement("div");
    bubble.className = "bubble";
    const txt = document.createElement("span");
    txt.className = "txt";
    // Negrita al estilo WhatsApp (*texto*), sin usar innerHTML
    text.split(/\\*([^*\\n]+)\\*/g).forEach((part, i) => {
      if (!part) return;
      const node = i % 2 ? document.createElement("b") : document.createTextNode(part);
      if (i % 2) node.textContent = part;
      txt.appendChild(node);
    });
    const time = document.createElement("span");
    time.className = "time";
    time.textContent = timeNow();
    bubble.appendChild(txt);
    bubble.appendChild(time);
    row.appendChild(bubble);
    thread.appendChild(row);
    thread.scrollTop = thread.scrollHeight;
  }

  function showTyping() {
    const row = document.createElement("div");
    row.className = "typing-row";
    row.id = "typing-row";
    row.innerHTML = '<div class="typing-bubble"><span></span><span></span><span></span></div>';
    thread.appendChild(row);
    thread.scrollTop = thread.scrollHeight;
  }
  function hideTyping() {
    const row = document.getElementById("typing-row");
    if (row) row.remove();
  }

  async function send() {
    const message = input.value.trim();
    if (!message) return;
    input.value = "";
    sendBtn.disabled = true;
    addBubble(message, "user");
    status.textContent = "escribiendo…";
    status.classList.add("typing");
    showTyping();

    try {
      const res = await fetch(${jsString(view.endpoint)}, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitorId, message }),
      });
      const data = await res.json();
      hideTyping();
      addBubble(data.reply || "(sin respuesta)", "bot");
    } catch (err) {
      hideTyping();
      addBubble("No se pudo conectar con el bot. Intenta de nuevo.", "bot");
    } finally {
      status.textContent = "en línea";
      status.classList.remove("typing");
      sendBtn.disabled = false;
      input.focus();
    }
  }

  sendBtn.addEventListener("click", send);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") send();
  });

  addBubble(${jsString(view.greeting)}, "bot");
})();
</script>
</body>
</html>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
