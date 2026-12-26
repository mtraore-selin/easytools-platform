import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { unzipSync, strFromU8 } from "fflate";
import { PDFDocument } from "pdf-lib";

test("télécharge un Word modifiable dans l’ordre du PDF, sans téléverser le document", async ({ page }, testInfo) => {
  await page.goto("/fr/convertir");
  await page.getByRole("searchbox", { name: "Rechercher un outil" }).fill("pdf docx");
  await page.getByRole("link", { name: /Convertir un PDF en Word/ }).click();
  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await expect(workspace).toHaveAttribute("data-ready", "true", { timeout: 15_000 });

  const pdf = await PDFDocument.create();
  pdf.addPage().drawText("École & bibliothèque <Lyon>");
  pdf.addPage();
  pdf.addPage().drawText("Dernière page");
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET" || new URL(request.url()).origin !== origin) unexpected.push(request.url());
  });
  await workspace.getByLabel("Choisir un fichier PDF").setInputFiles({
    name: "lecture.pdf", mimeType: "application/pdf", buffer: Buffer.from(await pdf.save()),
  });
  await expect(workspace.getByRole("status")).toHaveText("Texte récupéré · 2 sur 3 pages.");
  await expect(workspace.getByRole("textbox", { name: "Aperçu du texte" }))
    .toHaveValue("École & bibliothèque <Lyon>\n\nDernière page");
  await expect(workspace.getByRole("link", { name: /OCR/ })).toHaveAttribute("href", "/fr/outils/ocr-pdf");

  const pending = page.waitForEvent("download");
  await workspace.getByRole("button", { name: "Télécharger le document Word" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("lecture.docx");
  const path = testInfo.outputPath("lecture.docx");
  await download.saveAs(path);
  const parts = unzipSync(new Uint8Array(await readFile(path)));
  expect(Object.keys(parts)).toEqual(["[Content_Types].xml", "_rels/.rels", "word/document.xml"]);
  const xml = strFromU8(parts["word/document.xml"]);
  expect(xml).toMatch(/École &amp; bibliothèque &lt;Lyon&gt;.*<w:pageBreakBefore\/>.*Dernière page/s);

  const blank = await PDFDocument.create();
  blank.addPage();
  await workspace.getByLabel("Changer de PDF").setInputFiles({
    name: "sans-texte.pdf", mimeType: "application/pdf", buffer: Buffer.from(await blank.save()),
  });
  await expect(workspace.getByRole("status")).toHaveText("Aucun texte sélectionnable trouvé dans ce PDF.");
  await expect(workspace.getByRole("button", { name: "Télécharger le document Word" })).toHaveCount(0);
  expect(unexpected).toEqual([]);
});
