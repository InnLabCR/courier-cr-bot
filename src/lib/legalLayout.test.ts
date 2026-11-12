import { describe, expect, it } from "vitest";
import { legalPage } from "./legalLayout";
import { renderTermsPage } from "../routes/terms";

describe("paginas legales", () => {
  it("escapa el nombre de la empresa en el titulo y el encabezado", () => {
    const html = legalPage({ title: "Prueba", courierName: "<script>x</script>", updated: "hoy", body: "<p>ok</p>" });
    expect(html).not.toContain("<script>x</script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("<p>ok</p>");
  });

  it("los terminos nombran a la empresa y enlazan al aviso de privacidad", () => {
    const html = renderTermsPage("Courier CR");
    expect(html).toContain("Términos del servicio");
    expect(html).toContain("Courier CR");
    expect(html).toContain('href="/privacidad"');
    expect(html).toContain("inteligencia artificial");
  });
});
