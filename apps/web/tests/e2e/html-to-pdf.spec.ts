import { expect, test } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

test("imprime le HTML avec ses styles intégrés et son texte sélectionnable", async ({ page, context }) => {
  await page.goto("/fr/convertir");
  await expect(page.getByRole("link", { name: "Convertir un HTML en PDF" })).toHaveAttribute("href", "/fr/outils/html-en-pdf");
  await page.goto("/fr/outils/html-en-pdf");
  const workspace = page.getByRole("region", { name: "Préparez votre document" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  await context.route((url) => /^https?:$/.test(url.protocol) && url.origin !== origin, async (route) => {
    unexpected.push(route.request().url());
    await route.abort();
  });
  context.on("request", (request) => {
    if (request.method() !== "GET") unexpected.push(request.url());
  });
  const source = `<!doctype html><html><head>
    <style>.titre { color: #146559; background-image: url("https://example.invalid/background.png"); }</style>
    <link rel="stylesheet" href="https://example.invalid/styles.css">
    </head><body>
    <h1 class="titre">Fiche de révision</h1>
    <table><tr><th>Mesure</th><th>Volume</th></tr><tr><td>Équivalence</td><td>12 mL</td></tr></table>
    <img src="https://example.invalid/courbe.png" alt="Courbe">
    </body></html>`;
  const action = workspace.getByRole("button", { name: "Enregistrer en PDF" });
  await expect(action).toBeDisabled();
  await workspace.getByLabel("Importer un fichier").setInputFiles({
    name: "fiche.html", mimeType: "text/html", buffer: Buffer.from(source),
  });
  await expect(workspace.getByRole("status")).toHaveText("fiche.html");
  const preview = page.frameLocator('iframe[title="Aperçu du HTML"]');
  await expect(preview.getByRole("heading", { name: "Fiche de révision" })).toHaveCSS("color", "rgb(20, 101, 89)");
  await expect(preview.locator("img, link")).toHaveCount(0);
  await expect(preview.getByText("Courbe", { exact: false })).toBeVisible();
  await workspace.getByRole("textbox", { name: "Code HTML" }).fill(source.replace("12 mL", "14 mL"));
  await expect(preview.getByRole("cell", { name: "14 mL" })).toBeVisible();

  await preview.locator("body").evaluate((body) => {
    body.ownerDocument.defaultView!.print = () => body.setAttribute("data-test-print", "true");
  });
  await action.click();
  await expect(preview.locator("body")).toHaveAttribute("data-test-print", "true");

  const printPage = await context.newPage();
  await printPage.setContent(await preview.locator("html").evaluate((html) => "<!doctype html>" + html.outerHTML));
  const pdf = getDocument({ data: Uint8Array.from(await printPage.pdf({ preferCSSPageSize: true })), useSystemFonts: true });
  try {
    const output = await pdf.promise;
    expect(output.numPages).toBe(1);
    const first = await output.getPage(1);
    expect(first.getViewport({ scale: 1 }).width).toBeCloseTo(595, 0);
    expect((await first.getTextContent()).items.map((item) => "str" in item ? item.str : "").join(" "))
      .toMatch(/Fiche de révision.*Équivalence.*14 mL/);
  } finally {
    await pdf.destroy();
    await printPage.close();
  }
  expect(unexpected).toEqual([]);
});
