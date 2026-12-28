import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { PDFDocument, rgb } from "pdf-lib";

test("télécharge un EPUB adaptable puis le rouvre avec les pages du PDF dans le bon ordre", async ({ page }, testInfo) => {
  await page.goto("/fr/convertir");
  await page.getByRole("searchbox", { name: "Rechercher un outil" }).fill("pdf epub liseuse");
  await page.getByRole("link", { name: /Convertir un PDF en EPUB/ }).click();
  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await expect(workspace).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  await workspace.getByRole("radio", { name: "Texte adaptable" }).check();
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText("École & bibliothèque", { x: 45, y: 765 });
  pdf.addPage();
  pdf.addPage().drawText("Dernière page", { x: 45, y: 765 });

  const unexpected: string[] = [];
  const origin = new URL(page.url()).origin;
  page.on("request", (request) => {
    if (request.method() !== "GET" || new URL(request.url()).origin !== origin) unexpected.push(request.url());
  });
  await workspace.getByLabel("Choisir un fichier PDF").setInputFiles({
    name: "lecture.pdf", mimeType: "application/pdf", buffer: Buffer.from(await pdf.save()),
  });
  await expect(workspace.getByRole("status")).toHaveText("2 pages de texte récupérées sur 3.");
  await expect(workspace.getByText("École & bibliothèque")).toBeVisible();
  await workspace.getByRole("textbox", { name: "Titre du livre" }).fill("Lectures d’été");
  await workspace.getByRole("combobox", { name: "Page du PDF" }).selectOption("1");
  await expect(workspace.getByText("Dernière page")).toBeVisible();

  const pending = page.waitForEvent("download");
  await workspace.getByRole("button", { name: "Télécharger le livre EPUB" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("lecture.epub");
  const path = testInfo.outputPath("lecture.epub");
  await download.saveAs(path);
  const parts = unzipSync(new Uint8Array(await readFile(path)));
  expect(strFromU8(parts["EPUB/nav.xhtml"])).toMatch(/Page 1.*Page 3/s);
  expect(parts["EPUB/page-2.xhtml"]).toBeUndefined();

  await page.goto("/fr/outils/epub-en-pdf");
  const epub = page.getByRole("region", { name: "Choisissez votre EPUB" });
  await expect(epub).toHaveAttribute("data-ready", "true");
  await epub.getByLabel("Choisir un fichier EPUB").setInputFiles(path);
  await expect(page.getByRole("heading", { name: "Lectures d’été" })).toBeVisible();
  const chapters = page.locator(".epub-chapter");
  await expect(chapters.nth(0)).toContainText("École & bibliothèque");
  await expect(chapters.nth(1)).toContainText("Dernière page");
  expect(unexpected).toEqual([]);
});

test("conserve les couleurs, les proportions et le texte sélectionnable en mise en page fixe", async ({ page }, testInfo) => {
  await page.goto("/fr/outils/pdf-en-epub");
  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  await expect(workspace.getByRole("radio", { name: "Conserver la mise en page" })).toBeChecked();
  const pdf = await PDFDocument.create();
  const firstPage = pdf.addPage([180, 90]);
  firstPage.drawRectangle({ width: 180, height: 90, color: rgb(0, .5, 0) });
  firstPage.drawText("Texte à copier & coller", { x: 15, y: 58, size: 12, color: rgb(1, 1, 1) });
  pdf.addPage([120, 200]).drawRectangle({ width: 120, height: 200, color: rgb(0, 0, 1) });
  await workspace.getByLabel("Choisir un fichier PDF").setInputFiles({
    name: "diapositives.pdf", mimeType: "application/pdf", buffer: Buffer.from(await pdf.save()),
  });
  await expect(workspace.getByRole("status")).toHaveText("2 pages prêtes avec la mise en page d’origine.");
  await workspace.getByRole("combobox", { name: "Page du PDF" }).selectOption("1");
  await expect(workspace.getByRole("img", { name: "Aperçu de la page 2" })).toBeVisible();

  const pending = page.waitForEvent("download");
  await workspace.getByRole("button", { name: "Télécharger le livre EPUB" }).click();
  const download = await pending;
  const path = testInfo.outputPath("diapositives.epub");
  await download.saveAs(path);
  const parts = unzipSync(new Uint8Array(await readFile(path)));
  expect(strFromU8(parts["EPUB/book.opf"])).toContain('<meta property="rendition:layout">pre-paginated</meta>');
  const chapter = strFromU8(parts["EPUB/page-1.xhtml"]);
  expect(chapter).toContain('content="width=360, height=180"');
  expect(strFromU8(parts["EPUB/page-2.xhtml"])).toContain('content="width=240, height=400"');
  expect(strFromU8(parts["EPUB/page-2.xhtml"])).not.toContain("pdf-text-layer");
  const pixels = await page.evaluate(async (images) => Promise.all(images.map(async (bytes) => {
    const bitmap = await createImageBitmap(new Blob([Uint8Array.from(bytes)], { type: "image/png" }));
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    return [...context.getImageData(5, 5, 1, 1).data];
  })), [[...parts["EPUB/page-1.png"]], [...parts["EPUB/page-2.png"]]]);
  expect(pixels).toEqual([[0, 128, 0, 255], [0, 0, 255, 255]]);

  const image = Buffer.from(parts["EPUB/page-1.png"]).toString("base64");
  await page.setContent(chapter
    .replace('<link rel="stylesheet" type="text/css" href="book.css"/>', `<style>${strFromU8(parts["EPUB/book.css"])}</style>`)
    .replace('src="page-1.png"', `src="data:image/png;base64,${image}"`));
  const text = page.getByText("Texte à copier & coller", { exact: true });
  await expect(text).toHaveCSS("color", "rgba(0, 0, 0, 0)");
  await expect(text).toHaveCSS("user-select", "text");
  const box = (await text.boundingBox())!;
  await page.mouse.move(box.x + 1, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 1, box.y + box.height / 2, { steps: 10 });
  await page.mouse.up();
  expect(await page.evaluate(() => getSelection()?.toString())).toBe("Texte à copier & coller");
});
