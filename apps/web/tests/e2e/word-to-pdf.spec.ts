import { expect, test } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { sampleWord } from "../fixtures/word";

test("prévisualise et imprime un DOCX avec son titre, son tableau et son saut de page", async ({ page, context }) => {
  await page.goto("/fr/convertir");
  await page.getByRole("link", { name: "Convertir un Word en PDF" }).click();
  const workspace = page.getByRole("region", { name: "Choisissez votre document Word" });
  await expect(workspace).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET" || new URL(request.url()).origin !== origin) unexpected.push(request.url());
  });
  await workspace.getByLabel("Choisir un fichier DOCX").setInputFiles({
    name: "révision.docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: Buffer.from(sampleWord()),
  });
  await expect(workspace.getByRole("status")).toHaveText("Aperçu prêt pour l’impression.");
  const preview = page.frameLocator('iframe[title="Aperçu du document Word"]');
  await expect(preview.getByText("Document de révision")).toHaveCSS("color", "rgb(20, 101, 89)");
  await expect(preview.getByRole("cell", { name: "Conductivité" })).toBeVisible();
  await expect(preview.locator("section.print-word")).toHaveCount(2);
  await expect(preview.getByText("Référence du document")).not.toHaveAttribute("href", "https://example.invalid/");
  await preview.locator("body").evaluate((body) => {
    body.ownerDocument.defaultView!.print = () => body.setAttribute("data-test-print", "true");
  });
  await workspace.getByRole("button", { name: "Enregistrer en PDF" }).click();
  await expect(preview.locator("body")).toHaveAttribute("data-test-print", "true");

  const printPage = await context.newPage();
  await printPage.setContent(await preview.locator("html").evaluate((html) => "<!doctype html>" + html.outerHTML));
  const pdf = getDocument({ data: Uint8Array.from(await printPage.pdf({ preferCSSPageSize: true })), useSystemFonts: true });
  try {
    const output = await pdf.promise;
    expect(output.numPages).toBe(2);
    const first = await output.getPage(1);
    expect(first.getViewport({ scale: 1 }).width).toBeCloseTo(595, 0);
    const textOf = async (number: number) => (await (await output.getPage(number)).getTextContent()).items
      .map((item) => "str" in item ? item.str : "").join(" ");
    expect(await textOf(1)).toMatch(/Document de révision.*Ion.*Conductivité/);
    expect(await textOf(2)).toContain("Dernière page");
  } finally {
    await pdf.destroy();
    await printPage.close();
  }
  expect(unexpected).toEqual([]);
});
