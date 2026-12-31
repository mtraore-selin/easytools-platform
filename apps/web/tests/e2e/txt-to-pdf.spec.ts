import { expect, test } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

test("imprime un TXT sur plusieurs pages en conservant le texte brut", async ({ page, context }) => {
  await page.goto("/fr/convertir");
  await expect(page.getByRole("link", { name: "Convertir un TXT en PDF" })).toHaveAttribute("href", "/fr/outils/txt-en-pdf");
  await page.goto("/fr/outils/txt-en-pdf");
  const workspace = page.getByRole("region", { name: "Préparez votre document" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET" || new URL(request.url()).origin !== origin) unexpected.push(request.url());
  });
  const source = [
    "# Notes de révision",
    "",
    "    Ligne indentée",
    "<strong>Texte brut</strong>",
    "x".repeat(280),
    ...Array.from({ length: 95 }, (_, index) => `Mesure ${index + 1}`),
    "Fin des mesures",
  ].join("\n");
  const action = workspace.getByRole("button", { name: "Enregistrer en PDF" });
  await expect(action).toBeDisabled();
  await workspace.getByLabel("Importer un fichier").setInputFiles({
    name: "révision.txt", mimeType: "text/plain", buffer: Buffer.from(source),
  });
  await expect(workspace.getByRole("status")).toHaveText("révision.txt");
  const preview = page.frameLocator('iframe[title="Aperçu du TXT"]');
  const text = preview.locator("pre");
  await expect(text).toHaveCSS("white-space", "pre-wrap");
  expect(await text.textContent()).toBe(source);
  await expect(text.locator("strong")).toHaveCount(0);
  expect(await text.evaluate((block) => block.scrollWidth <= block.clientWidth)).toBe(true);

  const edited = source.replace("Fin des mesures", "Fin des mesures vérifiées");
  await workspace.getByRole("textbox", { name: "Texte brut" }).fill(edited);
  await expect.poll(() => text.textContent()).toBe(edited);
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
    expect(output.numPages).toBeGreaterThan(1);
    const first = await output.getPage(1);
    expect(first.getViewport({ scale: 1 }).width).toBeCloseTo(595, 0);
    const textOf = async (number: number) => (await (await output.getPage(number)).getTextContent()).items
      .map((item) => "str" in item ? item.str : "").join(" ").replace(/\s+/g, " ");
    expect(await textOf(1)).toMatch(/# Notes de révision.*<strong>Texte brut<\/strong>/s);
    expect(await textOf(output.numPages)).toContain("Fin des mesures vérifiées");
  } finally {
    await pdf.destroy();
    await printPage.close();
  }
  expect(unexpected).toEqual([]);
});
