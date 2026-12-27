import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

test("télécharge une diapositive par page avec du texte modifiable ou des images, sans téléverser le PDF", async ({ page }, testInfo) => {
  await page.goto("/fr/convertir");
  await page.getByRole("searchbox", { name: "Rechercher un outil" }).fill("pdf pptx");
  await page.getByRole("link", { name: /Convertir un PDF en PowerPoint/ }).click();
  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await expect(workspace).toHaveAttribute("data-ready", "true", { timeout: 15_000 });

  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.HelveticaBold);
  const title = pdf.addPage([300, 400]);
  title.drawText("École & bibliothèque", { x: 25, y: 330, font, size: 20, color: rgb(0, .45, .35) });
  const image = pdf.addPage([400, 200]);
  image.drawRectangle({ width: 400, height: 200, color: rgb(.1, .2, .8) });
  pdf.addPage([300, 400]).drawText("Dernière page", { x: 25, y: 330, font, size: 20 });

  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET" || new URL(request.url()).origin !== origin) unexpected.push(request.url());
  });
  await workspace.getByLabel("Choisir un fichier PDF").setInputFiles({
    name: "cours.pdf", mimeType: "application/pdf", buffer: Buffer.from(await pdf.save()),
  });
  await expect(workspace.getByRole("status")).toHaveText("Présentation prête · 3 diapositives.");
  const preview = workspace.getByRole("region", { name: "Aperçu de la présentation" });
  await expect(preview.getByText("École & bibliothèque")).toBeVisible();
  await preview.getByRole("button", { name: "Diapositive suivante" }).press("Enter");
  await expect(preview.getByText("Aucun texte sélectionnable sur cette page.")).toBeVisible();
  await preview.getByRole("combobox").selectOption("2");
  await expect(preview.getByText("Dernière page")).toBeVisible();

  async function downloadParts(mode: string) {
    const pending = page.waitForEvent("download");
    await workspace.getByRole("button", { name: "Télécharger la présentation PowerPoint" }).click();
    const download = await pending;
    expect(download.suggestedFilename()).toBe("cours.pptx");
    const path = testInfo.outputPath(`${mode}.pptx`);
    await download.saveAs(path);
    return unzipSync(new Uint8Array(await readFile(path)));
  }

  const editable = await downloadParts("texte");
  const editableSlides = [1, 2, 3].map((number) => strFromU8(editable[`ppt/slides/slide${number}.xml`]));
  expect(editableSlides[0]).toContain("<a:t>École &amp; bibliothèque</a:t>");
  expect(editableSlides[0]).toMatch(/<a:srgbClr val="00[67][0-9A-F][56][0-9A-F]"/);
  expect(editableSlides[1]).not.toContain("<a:t>");
  expect(editableSlides[2]).toContain("<a:t>Dernière page</a:t>");
  expect(editableSlides.join("")).not.toContain("<p:pic>");

  await workspace.getByRole("radio", { name: "Pages en images" }).check();
  await expect(preview.getByRole("img", { name: "Page 1 du PDF" })).toBeVisible();
  await preview.getByRole("combobox").selectOption("1");
  await expect(preview.getByRole("img", { name: "Page 2 du PDF" })).toBeVisible();
  const visual = await downloadParts("images");
  const media = Object.keys(visual).filter((part) => /^ppt\/media\/.*\.png$/.test(part));
  expect(media).toHaveLength(3);
  const pixel = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(new Blob([Uint8Array.from(data)], { type: "image/png" }));
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    return [...context.getImageData(10, 10, 1, 1).data];
  }, [...visual[media[1]]]);
  expect(pixel).toEqual([26, 51, 204, 255]);
  expect(strFromU8(visual["ppt/slides/slide2.xml"])).toContain('descr="Page 2 du PDF"');
  expect(unexpected).toEqual([]);
});
