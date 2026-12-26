import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { unzipSync, strFromU8 } from "fflate";
import { degrees, PDFDocument, rgb, StandardFonts } from "pdf-lib";

test("télécharge un Word modifiable dans l’ordre du PDF, sans téléverser le document", async ({ page }, testInfo) => {
  await page.goto("/fr/convertir");
  await page.getByRole("searchbox", { name: "Rechercher un outil" }).fill("pdf docx");
  await page.getByRole("link", { name: /Convertir un PDF en Word/ }).click();
  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await expect(workspace).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  await expect(workspace.getByRole("radio", { name: "Texte modifiable et mise en forme" })).toBeChecked();

  const pdf = await PDFDocument.create();
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  pdf.addPage().drawText("École & bibliothèque <Lyon>", { x: 42, y: 765, font: bold, size: 18, color: rgb(0, .5, 0) });
  pdf.addPage();
  pdf.addPage().drawText("Dernière page", { x: 42, y: 765 });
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
  expect(xml).toMatch(/<w:b\/>.*<w:color w:val="00[78][0-9A-F]00"\/>.*<w:sz w:val="36"\/>.*École &amp; bibliothèque &lt;Lyon&gt;.*Dernière page/s);
  expect(xml.match(/<w:sectPr>/g)).toHaveLength(2);

  const blank = await PDFDocument.create();
  blank.addPage();
  await workspace.getByLabel("Changer de PDF").setInputFiles({
    name: "sans-texte.pdf", mimeType: "application/pdf", buffer: Buffer.from(await blank.save()),
  });
  await expect(workspace.getByRole("status")).toHaveText("Aucun texte sélectionnable trouvé dans ce PDF.");
  await expect(workspace.getByRole("button", { name: "Télécharger le document Word" })).toHaveCount(0);
  expect(unexpected).toEqual([]);
});

test("conserve l’apparence, les dimensions et l’ordre des pages dans le mode images", async ({ page }, testInfo) => {
  await page.goto("/fr/outils/pdf-en-word");
  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  await workspace.getByRole("radio", { name: "Pages en images" }).check();
  const source = await PDFDocument.create();
  const portrait = source.addPage([180, 240]);
  portrait.drawRectangle({ width: 180, height: 240, color: rgb(0, .5, 0) });
  portrait.drawText("Titre et tableau", { x: 24, y: 180, size: 15 });
  const rotated = source.addPage([300, 400]);
  rotated.setCropBox(10, 20, 200, 300);
  rotated.setRotation(degrees(90));
  rotated.drawRectangle({ width: 300, height: 400, color: rgb(0, 0, 1) });
  await workspace.getByLabel("Choisir un fichier PDF").setInputFiles({
    name: "mise-en-page.pdf", mimeType: "application/pdf", buffer: Buffer.from(await source.save()),
  });
  await expect(workspace.getByRole("img", { name: "Première page du document Word" })).toBeVisible();
  await expect(workspace.getByRole("status")).toHaveText("Document Word prêt · 2 pages.");
  const pending = page.waitForEvent("download");
  await workspace.getByRole("button", { name: "Télécharger le document Word" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("mise-en-page.docx");
  const path = testInfo.outputPath("mise-en-page.docx");
  await download.saveAs(path);
  const parts = unzipSync(new Uint8Array(await readFile(path)));
  const document = strFromU8(parts["word/document.xml"]);
  expect(document).toMatch(/r:embed="rId1".*r:embed="rId2"/s);
  expect(document).toMatch(/w:w="3600" w:h="4800" w:orient="portrait".*w:w="6000" w:h="4000" w:orient="landscape"/s);
  const relationships = strFromU8(parts["word/_rels/document.xml.rels"]);
  expect(relationships).toMatch(/Id="rId1"[^>]+Target="media\/page-1.png".*Id="rId2"[^>]+Target="media\/page-2.png"/s);
  const pixels = await page.evaluate(async (images) => {
    return Promise.all(images.map(async (bytes) => {
      const bitmap = await createImageBitmap(new Blob([Uint8Array.from(bytes)], { type: "image/png" }));
      try {
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const context = canvas.getContext("2d")!;
        context.drawImage(bitmap, 0, 0);
        return { width: bitmap.width, height: bitmap.height, color: Array.from(context.getImageData(10, 10, 1, 1).data) };
      } finally {
        bitmap.close();
      }
    }));
  }, ["word/media/page-1.png", "word/media/page-2.png"].map((name) => [...parts[name]]));
  expect(pixels).toEqual([
    { width: 540, height: 720, color: [0, 128, 0, 255] },
    { width: 900, height: 600, color: [0, 0, 255, 255] },
  ]);
});
