import { expect, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

test("extrait les images à leur taille d’origine et télécharge un PNG sans téléversement", async ({ page }) => {
  await page.goto("/fr/outils/extraire-images-pdf");
  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  const [png, jpeg] = await page.evaluate(() => {
    const canvas = window.document.createElement("canvas");
    canvas.width = 60;
    canvas.height = 30;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ff0000";
    ctx.fillRect(0, 0, 30, 30);
    ctx.fillStyle = "#0000ff";
    ctx.fillRect(30, 0, 30, 30);
    return [canvas.toDataURL("image/png"), canvas.toDataURL("image/jpeg")];
  });
  const document = await PDFDocument.create();
  document.addPage([300, 400]).drawText("Page sans image");
  const illustrated = document.addPage([300, 400]);
  const picture = await document.embedPng(png);
  illustrated.drawImage(picture, { width: 120, height: 60 });
  illustrated.drawImage(picture, { x: 150, width: 120, height: 60 });
  illustrated.drawImage(await document.embedJpg(jpeg), { y: 80, width: 180, height: 90 });

  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() === "GET" && url.origin === origin
      && (url.pathname.startsWith("/_next/static/") || url.protocol === "blob:")) return;
    unexpected.push(`${request.method()} ${url.pathname}`);
  });
  await workspace.getByLabel("Choisir un fichier PDF").setInputFiles({
    name: "rapport.pdf", mimeType: "application/pdf", buffer: Buffer.from(await document.save()),
  });
  await expect(workspace.getByRole("status")).toHaveText("2 images prêtes à télécharger.");
  const results = workspace.getByRole("list", { name: "Images extraites" });
  await expect(results.getByRole("listitem")).toHaveCount(2);
  await expect(results.getByRole("listitem").first()).toContainText("Page 2");
  await expect(results.getByRole("listitem").first()).toContainText("60 × 30 px");
  const pending = page.waitForEvent("download");
  await results.getByRole("link", { name: "Télécharger l’image 1" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("rapport-page-2-image-1.png");
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(Buffer.from(chunk));
  const exported = Buffer.concat(chunks);
  expect([...exported.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  expect([exported.readUInt32BE(16), exported.readUInt32BE(20)]).toEqual([60, 30]);
  const pixel = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(data)], { type: "image/png" }));
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d")!;
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    return [...context.getImageData(5, 5, 1, 1).data];
  }, [...exported]);
  expect(pixel).toEqual([255, 0, 0, 255]);
  expect(unexpected).toEqual([]);
});
