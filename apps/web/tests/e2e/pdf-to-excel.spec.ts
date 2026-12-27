import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { PDFDocument, StandardFonts } from "pdf-lib";

test("détecte des tableaux dans l’ordre des pages et ouvre des colonnes modifiables dans un classeur local", async ({ page }, testInfo) => {
  await page.goto("/fr/convertir");
  await page.getByRole("searchbox", { name: "Rechercher un outil" }).fill("pdf xlsx");
  await page.getByRole("link", { name: /Convertir un PDF en Excel/ }).click();
  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await expect(workspace).toHaveAttribute("data-ready", "true", { timeout: 15_000 });

  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const first = pdf.addPage();
  first.drawText("Suivi des articles", { x: 45, y: 765, font, size: 15 });
  // The number column is emitted before the labels and lines up on its right edge.
  const numbers = ["Montant", "14,5", "1250,25", "=2+2"];
  numbers.forEach((value, index) => {
    first.drawText(value, { x: 310 - font.widthOfTextAtSize(value, 12), y: 710 - 20 * index, size: 12, font });
  });
  ["Article", "Poires & pommes", "Confiture", "Code 001"].forEach((value, index) => {
    first.drawText(value, { x: 45, y: 710 - 20 * index, size: 12, font });
  });
  pdf.addPage();
  const third = pdf.addPage();
  third.drawText("Total", { x: 45, y: 710, size: 12, font });
  third.drawText("Quantité", { x: 260, y: 710, size: 12, font });
  third.drawText("Pommes", { x: 45, y: 690, size: 12, font });
  third.drawText("120", { x: 260, y: 690, size: 12, font });

  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET" || new URL(request.url()).origin !== origin) unexpected.push(request.url());
  });
  await workspace.getByLabel("Choisir un fichier PDF").setInputFiles({
    name: "articles.pdf", mimeType: "application/pdf", buffer: Buffer.from(await pdf.save()),
  });
  await expect(workspace.getByRole("status")).toHaveText("2 tableaux détectés.");
  await expect(workspace.getByRole("cell", { name: "Poires & pommes" })).toBeVisible();
  await workspace.getByRole("combobox", { name: "Feuille à afficher" }).selectOption("1");
  await expect(workspace.getByRole("table", { name: "Page 3 - Tableau 1" })).toBeVisible();
  await expect(workspace.getByRole("cell", { name: "120" })).toBeVisible();

  const pending = page.waitForEvent("download");
  await workspace.getByRole("button", { name: "Télécharger le classeur Excel" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("articles.xlsx");
  const path = testInfo.outputPath("articles.xlsx");
  await download.saveAs(path);
  const parts = unzipSync(new Uint8Array(await readFile(path)));
  const sheet1 = strFromU8(parts["xl/worksheets/sheet1.xml"]);
  expect(sheet1).toContain('<c r="B3" t="n"><v>1250.25</v></c>');
  expect(sheet1).toContain('<c r="B4" t="inlineStr"><is><t xml:space="preserve">=2+2</t></is></c>');
  expect(strFromU8(parts["xl/worksheets/sheet2.xml"])).toContain('<c r="B2" t="n"><v>120</v></c>');
  expect(unexpected).toEqual([]);
});
