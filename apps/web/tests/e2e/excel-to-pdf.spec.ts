import { expect, test } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { sampleExcel } from "../fixtures/excel";

test("imprime les feuilles XLSX sélectionnées avec les valeurs et principaux styles, sans téléversement", async ({ page, context }) => {
  await page.goto("/fr/convertir");
  await page.getByRole("link", { name: "Convertir un Excel en PDF" }).click();
  const workspace = page.getByRole("region", { name: "Choisissez votre classeur Excel" });
  await expect(workspace).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET" || new URL(request.url()).origin !== origin) unexpected.push(request.url());
  });
  await workspace.getByLabel("Choisir un fichier XLSX").setInputFiles({
    name: "inventaire.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: Buffer.from(sampleExcel()),
  });
  await expect(workspace.getByRole("status")).toHaveText("2 feuilles à imprimer.");
  const preview = page.frameLocator('iframe[title="Aperçu du classeur Excel"]');
  await expect(preview.getByRole("cell", { name: "Articles disponibles" })).toHaveCSS("background-color", "rgb(20, 101, 89)");
  await expect(preview.getByRole("cell", { name: "Articles disponibles" })).toHaveAttribute("colspan", "3");
  await expect(preview.getByText("Archive privée")).toHaveCount(0);
  await expect(preview.getByText("Ligne masquée")).toHaveCount(0);
  await expect(preview.getByText("Colonne masquée")).toHaveCount(0);

  const printable = await context.newPage();
  async function printedText() {
    await printable.setContent(await preview.locator("html").evaluate((html) => "<!doctype html>" + html.outerHTML));
    const task = getDocument({ data: Uint8Array.from(await printable.pdf({ preferCSSPageSize: true })), useSystemFonts: true });
    try {
      const pdf = await task.promise;
      return await Promise.all(Array.from({ length: pdf.numPages }, async (_, index) =>
        (await (await pdf.getPage(index + 1)).getTextContent()).items.map((item) => "str" in item ? item.str : "").join(" ")));
    } finally { await task.destroy(); }
  }
  expect(await printedText()).toEqual([expect.stringMatching(/Inventaire.*00127.*12,50/), expect.stringContaining("Virement reçu")]);
  await workspace.getByRole("checkbox", { name: "Règlements" }).uncheck();
  await expect(preview.getByRole("table", { name: "Règlements" })).toHaveCount(0);
  expect(await printedText()).toEqual([expect.stringContaining("Poires & pommes")]);
  await printable.close();

  await preview.locator("body").evaluate((body) => {
    body.ownerDocument.defaultView!.print = () => body.setAttribute("data-test-print", "true");
  });
  await workspace.getByRole("button", { name: "Enregistrer en PDF" }).click();
  await expect(preview.locator("body")).toHaveAttribute("data-test-print", "true");
  await workspace.getByRole("checkbox", { name: "Inventaire" }).uncheck();
  await expect(workspace.getByRole("button", { name: "Enregistrer en PDF" })).toBeDisabled();
  expect(unexpected).toEqual([]);
});
