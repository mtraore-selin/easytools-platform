import { expect, test } from "@playwright/test";
import { PDFArray, PDFDocument, PDFRawStream } from "pdf-lib";

async function fixture(useObjectStreams: boolean): Promise<Buffer> {
  const document = await PDFDocument.create();
  for (const width of [400, 500, 600]) {
    document.addPage([width, 700]).drawText(`Page ${width}`);
  }
  return Buffer.from(await document.save({ useObjectStreams }));
}

test("télécharge un PDF plus léger avec les pages dans le même ordre", async ({ page }) => {
  await page.goto("/fr/outils/compresser-pdf");
  await expect(page.locator("[data-ready='true']")).toBeVisible();
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.context().on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin === origin && url.pathname.startsWith("/_next/static/")
      && request.method() === "GET" && request.postData() === null) return;
    unexpected.push(`${request.method()} ${url.pathname}`);
  });

  const source = await fixture(false);
  await page.getByLabel("Choisir un fichier PDF").setInputFiles({
    name: "source.pdf", mimeType: "application/pdf", buffer: source,
  });
  await page.getByRole("button", { name: "Compresser le PDF" }).click();
  const result = page.getByRole("link", { name: "Télécharger le PDF compressé" });
  const download = page.waitForEvent("download");
  await result.click();
  const downloaded = await download;
  expect(downloaded.suggestedFilename()).toBe("source-compresse.pdf");
  const chunks: Buffer[] = [];
  for await (const chunk of await downloaded.createReadStream()) chunks.push(Buffer.from(chunk));
  const output = Buffer.concat(chunks);
  expect(output.byteLength).toBeLessThan(source.byteLength);
  const document = await PDFDocument.load(output);
  expect(document.getPages().map((pdfPage) => pdfPage.getWidth())).toEqual([400, 500, 600]);
  expect(unexpected).toEqual([]);
});

test("conserve un PDF déjà optimisé", async ({ page }) => {
  await page.goto("/fr/outils/compresser-pdf");
  await expect(page.locator("[data-ready='true']")).toBeVisible();
  await page.getByLabel("Choisir un fichier PDF").setInputFiles({
    name: "compact.pdf", mimeType: "application/pdf", buffer: await fixture(true),
  });
  await page.getByRole("button", { name: "Compresser le PDF" }).click();
  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await expect(workspace.getByRole("status")).toContainText("Aucun gain de taille");
  await expect(page.getByRole("link", { name: "Télécharger le PDF compressé" })).toHaveCount(0);
});

test("réduit un scan JPEG avec le mode fort et conserve le flux de texte", async ({ page }) => {
  await page.goto("/fr/outils/compresser-pdf");
  await expect(page.locator("[data-ready='true']")).toBeVisible();
  await expect(page.getByRole("radio", { name: /standard/i })).toBeChecked();
  const jpeg = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 2000;
    canvas.height = 1200;
    const context = canvas.getContext("2d")!;
    const image = context.createImageData(canvas.width, canvas.height);
    let seed = 123456;
    for (let i = 0; i < image.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      image.data[i] = seed >>> 24;
      image.data[i + 1] = (seed >>> 16) & 255;
      image.data[i + 2] = (seed >>> 8) & 255;
      image.data[i + 3] = 255;
    }
    context.putImageData(image, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.96);
  });
  const scan = await PDFDocument.create();
  const pdfPage = scan.addPage([600, 400]);
  pdfPage.drawImage(await scan.embedJpg(jpeg), { width: 600, height: 360 });
  pdfPage.drawText("Texte à conserver", { y: 380 });
  const source = Buffer.from(await scan.save());
  const original = await PDFDocument.load(source);
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.context().on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin === origin && url.pathname.startsWith("/_next/static/")
      && request.method() === "GET" && request.postData() === null) return;
    unexpected.push(`${request.method()} ${url.pathname}`);
  });

  await page.getByRole("radio", { name: /compression forte/i }).check();
  await page.getByLabel("Choisir un fichier PDF").setInputFiles({
    name: "scan.pdf", mimeType: "application/pdf", buffer: source,
  });
  await page.getByRole("button", { name: "Compresser le PDF" }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("link", { name: "Télécharger le PDF compressé" }).click();
  const chunks: Buffer[] = [];
  for await (const chunk of await (await pending).createReadStream()) chunks.push(Buffer.from(chunk));
  const output = Buffer.concat(chunks);
  expect(output.byteLength).toBeLessThan(source.byteLength * 0.5);
  const compressed = await PDFDocument.load(output);
  expect(compressed.getPages().map((entry) => entry.getSize())).toEqual([{ width: 600, height: 400 }]);
  const readContents = (doc: PDFDocument) => {
    const contents = doc.getPage(0).node.Contents();
    const streams = contents instanceof PDFArray
      ? contents.asArray().map((ref) => doc.context.lookup(ref))
      : [contents];
    return streams.map((stream) => {
      if (!(stream instanceof PDFRawStream)) throw new Error("Flux PDF de test absent.");
      return stream.getContents();
    });
  };
  expect(readContents(compressed)).toEqual(readContents(original));
  expect(unexpected).toEqual([]);
});
