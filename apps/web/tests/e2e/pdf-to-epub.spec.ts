import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { PDFDocument } from "pdf-lib";

test("télécharge un EPUB adaptable puis le rouvre avec les pages du PDF dans le bon ordre", async ({ page }, testInfo) => {
  await page.goto("/fr/convertir");
  await page.getByRole("searchbox", { name: "Rechercher un outil" }).fill("pdf epub liseuse");
  await page.getByRole("link", { name: /Convertir un PDF en EPUB/ }).click();
  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await expect(workspace).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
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
