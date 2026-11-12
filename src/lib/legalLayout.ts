import { escapeHtml } from "./panelLayout";

// Estructura comun de las paginas publicas de texto legal (/privacidad, /terminos).
export function legalPage(opts: { title: string; courierName: string; updated: string; body: string }): string {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(opts.title)} · ${escapeHtml(opts.courierName)}</title>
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
  <h1>${escapeHtml(opts.title)}</h1>
  <p class="meta">Asistente virtual de ${escapeHtml(opts.courierName)} · Actualizado el ${escapeHtml(opts.updated)}</p>
${opts.body}
</main>
</body>
</html>`;
}
