import { expect, test } from "@playwright/test";
import { decodePDFRawStream, PDFArray, PDFDocument, PDFRawStream } from "pdf-lib";

async function makePdf(pages: number, width: number): Promise<Buffer> {
  const document = await PDFDocument.create();
  for (let index = 0; index < pages; index += 1) document.addPage([width, 700]);
  return Buffer.from(await document.save());
}

test("fusionne deux PDF sans les envoyer au réseau", async ({ page }) => {
  const unexpectedRequests: string[] = [];
  let filesSelected = false;
  page.on("request", (request) => {
    if (!filesSelected) return;
    const url = new URL(request.url());
    const isStaticAsset = url.origin === "http://localhost:3000" && url.pathname.startsWith("/_next/");
    if (!isStaticAsset) unexpectedRequests.push(`${request.method()} ${request.url()}`);
  });

  await page.goto("/fr/outils/fusionner-pdf");
  await expect(page.locator("[data-ready='true']")).toBeVisible();
  const fileInput = page.getByLabel(/choisir des fichiers pdf/i);
  filesSelected = true;
  await fileInput.setInputFiles([
    { name: "premier.pdf", mimeType: "application/pdf", buffer: await makePdf(2, 400) },
    { name: "second.pdf", mimeType: "application/pdf", buffer: await makePdf(1, 500) },
  ]);
  await expect(page.getByRole("button", { name: /fusionner 2 pdf/i })).toBeEnabled();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /fusionner 2 pdf/i }).click();
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const result = await PDFDocument.load(Buffer.concat(chunks));

  expect(result.getPageCount()).toBe(3);
  expect(result.getPages().map((pdfPage) => pdfPage.getWidth())).toEqual([400, 400, 500]);
  expect(unexpectedRequests).toEqual([]);
  await expect(page.getByText(/fusion terminée/i)).toBeVisible();
});

test("applique les préréglages par fichier source après réorganisation puis numérote le PDF fusionné", async ({ page }) => {
  await page.goto("/fr/outils/fusionner-pdf");
  await expect(page.locator("[data-ready='true']")).toBeVisible();
  const unexpectedRequests: string[] = [];
  const origin = new URL(page.url()).origin;
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() !== "GET" || url.origin !== origin || !url.pathname.startsWith("/_next/static/")) {
      unexpectedRequests.push(`${request.method()} ${url.pathname}`);
    }
  });
  await page.getByLabel("Choisir des fichiers PDF").setInputFiles([
    { name: "numeros.pdf", mimeType: "application/pdf", buffer: await makePdf(2, 400) },
    { name: "entetes-pieds.pdf", mimeType: "application/pdf", buffer: await makePdf(1, 500) },
  ]);
  await page.getByRole("button", { name: "Monter entetes-pieds.pdf" }).click();
  await page.getByRole("button", { name: "Fusionner et numéroter" }).click();
  const workspace = page.getByRole("region", { name: "Masquer et numéroter le PDF fusionné" });
  const sources = workspace.getByRole("combobox", { name: "Fichier à nettoyer" });
  const header = workspace.getByRole("checkbox", { name: "Bande d’en-tête" });
  const footer = workspace.getByRole("checkbox", { name: "Bande de pied de page" });
  const bottomLeft = workspace.getByRole("checkbox", { name: "Numéro en bas à gauche" });
  await expect(sources).toHaveValue("0");
  await expect(sources.locator("option").first()).toHaveText("entetes-pieds.pdf · page 1");
  await expect(workspace.getByRole("spinbutton", { name: "Numéro de départ" })).toBeHidden();
  await header.check();
  await footer.check();
  await expect(workspace.locator(".page-mask-overlay")).toHaveCount(2);
  await footer.uncheck();
  await expect(workspace.locator(".page-mask-overlay")).toHaveCount(1);
  await footer.check();
  await sources.selectOption("1");
  await expect(sources.locator("option").nth(1)).toHaveText("numeros.pdf · pages 2-3");
  await expect(header).not.toBeChecked();
  await expect(footer).not.toBeChecked();
  await bottomLeft.check();
  await expect(workspace.locator(".page-mask-overlay")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const advanced = workspace.getByText("Affiner les zones ou la numérotation", { exact: true });
  await advanced.click();
  const zone = workspace.getByRole("group", { name: "Zone 1", exact: true });
  await zone.getByText("Ajuster la position et la taille").click();
  const rightEdge = zone.getByRole("slider", { name: "Droite" });
  await rightEdge.press("End");
  await expect(rightEdge).toHaveValue("100");

  await advanced.click();
  const pending = page.waitForEvent("download");
  await workspace.getByRole("button", { name: "Télécharger le PDF final" }).click();
  const download = await pending;
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(Buffer.from(chunk));
  const result = await PDFDocument.load(Buffer.concat(chunks));
  const pages = result.getPages();
  expect(pages.map((entry) => entry.getWidth())).toEqual([500, 400, 400]);
  const commands = pages.map((entry) => {
    const streams = entry.node.Contents();
    if (!(streams instanceof PDFArray)) throw new Error("Contenu PDF introuvable.");
    return streams.asArray().map((ref) => result.context.lookup(ref))
      .filter((stream) => stream instanceof PDFRawStream)
      .map((stream) => new TextDecoder().decode(decodePDFRawStream(stream).decode())).join("\n");
  });
  expect(commands.map((command) => command.match(/1 1 1 rg/g)?.length)).toEqual([2, 1, 1]);
  expect(commands.map((command) => command.match(/<([\dA-F]+)> Tj/)?.[1])).toEqual(["31", "32", "33"]);
  expect(commands[1]).toContain("400 0 l");
  expect(unexpectedRequests).toEqual([]);
});
