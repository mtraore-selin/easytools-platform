import { expect, test } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

test("importe et modifie du Markdown puis imprime un PDF au texte sélectionnable", async ({ page, context }) => {
  await page.goto("/fr/convertir");
  await page.getByRole("link", { name: "Convertir un Markdown en PDF" }).click();
  const workspace = page.getByRole("region", { name: "Préparez votre document" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  const editor = workspace.getByRole("textbox", { name: "Texte Markdown" });
  const print = workspace.getByRole("button", { name: "Enregistrer en PDF" });
  await expect(print).toBeDisabled();
  const preview = page.frameLocator('iframe[title="Aperçu du Markdown"]');
  await editor.fill("# Brouillon");
  await expect(preview.getByRole("heading", { name: "Brouillon" })).toBeVisible();

  const unexpected: string[] = [];
  const origin = new URL(page.url()).origin;
  page.on("request", (request) => {
    if (request.method() !== "GET" || new URL(request.url()).origin !== origin) unexpected.push(request.url());
  });
  const markdown = [
    "# Révision de chimie",
    "",
    "| Mesure | Valeur |",
    "| --- | ---: |",
    "| Volume | 12 mL |",
    "",
    "![Courbe de titrage](https://example.invalid/courbe.png)",
    "",
    "<strong>HTML brut</strong>",
  ].join("\n");
  await workspace.getByLabel("Importer un fichier").setInputFiles({
    name: "revision.md", mimeType: "text/markdown", buffer: Buffer.from(markdown),
  });
  await expect(workspace.getByRole("status")).toHaveText("revision.md");
  await expect(preview.getByRole("heading", { name: "Révision de chimie" })).toBeVisible();
  await expect(preview.getByRole("cell", { name: "12 mL" })).toBeVisible();
  await expect(preview.getByText("[Courbe de titrage]", { exact: true })).toBeVisible();
  await expect(preview.getByText("<strong>HTML brut</strong>", { exact: true })).toBeVisible();
  await expect(preview.locator("img, strong")).toHaveCount(0);

  await preview.locator("body").evaluate((body) => {
    body.ownerDocument.defaultView!.print = () => body.setAttribute("data-test-print", "true");
  });
  await print.click();
  await expect(preview.locator("body")).toHaveAttribute("data-test-print", "true");

  const printPage = await context.newPage();
  await printPage.setContent(await preview.locator("html").evaluate((html) => "<!doctype html>" + html.outerHTML));
  const pdf = getDocument({ data: Uint8Array.from(await printPage.pdf({ preferCSSPageSize: true })), useSystemFonts: true });
  try {
    const output = await pdf.promise;
    expect(output.numPages).toBe(1);
    const first = await output.getPage(1);
    expect(first.getViewport({ scale: 1 }).width).toBeCloseTo(595, 0);
    const content = await first.getTextContent();
    expect(content.items.map((item) => "str" in item ? item.str : "").join(" ")).toMatch(/Révision de chimie.*Volume.*12 mL/);
  } finally {
    await pdf.destroy();
    await printPage.close();
  }
  expect(unexpected).toEqual([]);
});
