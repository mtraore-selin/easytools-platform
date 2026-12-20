import { expect, test } from "@playwright/test";
import { decodePDFRawStream, degrees, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream, rgb } from "pdf-lib";

test("exporte des pages en image avec les pixels caviardés et sans les objets du PDF source", async ({ page, isMobile }) => {
  const original = await PDFDocument.create();
  original.setTitle("CONFIDENTIEL-DANS-LE-TITRE");
  await original.attach(Buffer.from("CONFIDENTIEL-DANS-LA-PIECE-JOINTE"), "annexe.txt", { mimeType: "text/plain" });
  const rotated = original.addPage([400, 350]);
  rotated.setCropBox(20, 30, 300, 250);
  rotated.setRotation(degrees(90));
  rotated.drawRectangle({ x: 20, y: 30, width: 300, height: 250, color: rgb(1, 0, 0) });
  rotated.drawText("SECRET", { x: 125, y: 125 });
  original.addPage([300, 400]).drawText("Page sans bande");

  await page.goto("/fr/outils/caviarder-pdf");
  await page.evaluate(() => { window.document.documentElement.style.scrollBehavior = "auto"; });
  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() === "GET" && url.origin === origin && url.pathname.startsWith("/_next/static/")) return;
    unexpected.push(`${request.method()} ${url.pathname}`);
  });
  await workspace.getByLabel("Choisir un fichier PDF").setInputFiles({
    name: "confidentiel.pdf", mimeType: "application/pdf", buffer: Buffer.from(await original.save()),
  });
  const downloadButton = workspace.getByRole("button", { name: "Télécharger la copie caviardée" });
  await expect(downloadButton).toBeDisabled();
  await workspace.getByRole("button", { name: "Tracer une zone sur l’aperçu" }).click();
  const drawing = workspace.locator(".page-mask-drawing");
  await drawing.scrollIntoViewIfNeeded();
  const rect = await drawing.boundingBox();
  if (!rect) throw new Error("Aperçu introuvable.");
  const first = { x: rect.x + rect.width * .2, y: rect.y + rect.height * .2 };
  const last = { x: rect.x + rect.width * .7, y: rect.y + rect.height * .7 };
  if (isMobile) {
    const session = await page.context().newCDPSession(page);
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [first] });
    await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [last] });
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await session.detach();
  } else {
    await page.mouse.move(first.x, first.y);
    await page.mouse.down();
    await page.mouse.move(last.x, last.y, { steps: 4 });
    await page.mouse.up();
  }
  await expect(workspace.locator(".page-mask-overlay")).toBeVisible();
  await expect(workspace.getByRole("textbox", { name: "Pages à caviarder" })).toHaveValue("1");
  const pending = page.waitForEvent("download");
  await downloadButton.click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("document-caviarde.pdf");
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(Buffer.from(chunk));
  const output = await PDFDocument.load(Buffer.concat(chunks), { updateMetadata: false });
  expect(output.getTitle()).toBeUndefined();
  expect(output.catalog.get(PDFName.of("Names"))).toBeUndefined();
  expect(output.getPages().map((entry) => [entry.getWidth(), entry.getHeight()])).toEqual([[250, 300], [300, 400]]);

  for (const [index, entry] of output.getPages().entries()) {
    const resources = entry.node.Resources()!;
    expect(resources.get(PDFName.of("Font"))?.toString() ?? "<<\n>>").toBe("<<\n>>");
    const images = resources.lookup(PDFName.of("XObject"), PDFDict);
    expect(images.keys()).toHaveLength(1);
    const image = images.lookup(images.keys()[0]);
    if (!(image instanceof PDFRawStream)) throw new Error("Image introuvable.");
    if (index !== 0) continue;
    const width = image.dict.lookup(PDFName.of("Width"), PDFNumber).asNumber();
    const height = image.dict.lookup(PDFName.of("Height"), PDFNumber).asNumber();
    const pixels = decodePDFRawStream(image).decode();
    const middle = (Math.floor(height / 2) * width + Math.floor(width / 2)) * 3;
    expect([...pixels.subarray(middle, middle + 3)]).toEqual([0, 0, 0]);
    expect([...pixels.subarray(0, 3)]).toEqual([255, 0, 0]);
  }
  expect(unexpected).toEqual([]);
});

test("permet de tracer une zone en choisissant deux coins", async ({ page, isMobile }) => {
  const original = await PDFDocument.create();
  original.addPage([300, 240]).drawText("Information à masquer", { x: 45, y: 120 });
  await page.goto("/fr/outils/caviarder-pdf");
  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  await workspace.getByLabel("Choisir un fichier PDF").setInputFiles({
    name: "notes.pdf", mimeType: "application/pdf", buffer: Buffer.from(await original.save()),
  });
  await workspace.getByRole("button", { name: "Tracer une zone sur l’aperçu" }).click();
  await expect(workspace.getByRole("button", { name: "Tracé en cours" })).toBeVisible();
  const drawing = workspace.locator(".page-mask-drawing");
  const position = { x: 40, y: 55 };
  if (isMobile) await drawing.tap({ position });
  else await drawing.click({ position });
  await expect(workspace.getByText("Premier coin placé.", { exact: false })).toBeVisible();
  await expect(drawing.locator(".page-mask-anchor")).toBeVisible();
  await expect(workspace.getByRole("button", { name: "Télécharger la copie caviardée" })).toBeDisabled();
  const opposite = { x: 200, y: 140 };
  if (isMobile) await drawing.tap({ position: opposite });
  else await drawing.click({ position: opposite });
  await expect(drawing).toHaveCount(0);
  await expect(workspace.locator(".page-mask-overlay")).toBeVisible();
  await expect(workspace.getByRole("button", { name: "Télécharger la copie caviardée" })).toBeEnabled();
});
