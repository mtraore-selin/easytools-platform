import { expect, test } from "@playwright/test";
import { degrees, decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream } from "pdf-lib";

test("signe une page tournée à l’endroit indiqué, sans téléverser le document", async ({ page }) => {
  const document = await PDFDocument.create();
  document.addPage([500, 700]).drawText("Page 1");
  const second = document.addPage([420, 700]);
  second.drawText("Page à signer", { x: 30, y: 40 });
  second.setRotation(degrees(90));
  const source = Buffer.from(await document.save());

  await page.goto("/fr/outils/signer-pdf");
  await expect(page.locator("[data-ready='true']")).toBeVisible();
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.context().on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol === "blob:" && url.origin === origin
      && request.resourceType() === "image" && request.method() === "GET" && request.postData() === null) return;
    if (url.origin === origin && url.pathname.startsWith("/_next/static/")
      && request.method() === "GET" && request.postData() === null) return;
    unexpected.push(`${request.method()} ${request.url()}`);
  });

  await page.getByLabel("Choisir un fichier PDF").setInputFiles({
    name: "rapport.pdf", mimeType: "application/pdf", buffer: source,
  });
  await page.getByLabel("Page à signer").selectOption("2");
  const preview = page.locator("[data-preview-ready='true']");
  await expect(preview.getByRole("img", { name: "Aperçu de la page 2" })).toBeVisible();
  await page.getByRole("button", { name: "Saisir au clavier" }).click();
  const name = page.getByRole("textbox", { name: "Nom à afficher" });
  await expect(name).toBeFocused();
  await page.keyboard.type("Camille Dupont");
  await expect(name).toHaveValue("Camille Dupont");
  await page.getByRole("button", { name: "Utiliser cette signature" }).click();
  await preview.click({ position: { x: 70, y: 60 } });
  await page.getByRole("slider", { name: "Taille" }).press("ArrowRight");
  const expected = await preview.evaluate((element) => {
    const viewport = element.getBoundingClientRect();
    const overlay = element.querySelector("[data-signature-overlay]")!.getBoundingClientRect();
    return {
      x: (overlay.bottom - viewport.top) / viewport.height * 420,
      y: (overlay.left - viewport.left) / viewport.width * 700,
    };
  });
  expect(await page.evaluate(() => window.document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.getByRole("button", { name: "Préparer le PDF" }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("link", { name: "Télécharger le PDF signé" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("rapport-signe.pdf");
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(Buffer.from(chunk));
  const output = await PDFDocument.load(Buffer.concat(chunks));
  expect(output.getPageCount()).toBe(2);
  expect(output.getPage(1).getRotation().angle).toBe(90);
  expect(output.getPage(0).node.Resources()?.lookup(PDFName.of("XObject"), PDFDict).keys()).toHaveLength(0);
  expect(output.getPage(1).node.Resources()?.lookup(PDFName.of("XObject"), PDFDict).keys()).toHaveLength(1);
  const contents = output.getPage(1).node.Contents();
  expect(contents).toBeInstanceOf(PDFArray);
  const streams = (contents as PDFArray).asArray().map((ref) => output.context.lookup(ref));
  const commands = streams.filter((stream) => stream instanceof PDFRawStream)
    .map((stream) => new TextDecoder().decode(decodePDFRawStream(stream).decode())).join("\n");
  const matches = [...commands.matchAll(/1 0 0 1 ([\d.]+) ([\d.]+) cm\s+[^\n]+ cm[\s\S]*?\/Image[^\s]+ Do/g)];
  expect(matches).toHaveLength(1);
  expect(Math.abs(Number(matches[0][1]) - expected.x)).toBeLessThan(1);
  expect(Math.abs(Number(matches[0][2]) - expected.y)).toBeLessThan(1);
  expect(unexpected).toEqual([]);
});

test("permet de dessiner puis de placer une signature", async ({ page }) => {
  const document = await PDFDocument.create();
  document.addPage([420, 600]);
  await page.goto("/fr/outils/signer-pdf");
  await expect(page.locator("[data-ready='true']")).toBeVisible();
  await page.getByLabel("Choisir un fichier PDF").setInputFiles({
    name: "rapport.pdf", mimeType: "application/pdf", buffer: Buffer.from(await document.save()),
  });
  const pad = page.getByRole("img", { name: "Zone de dessin de la signature" });
  await pad.scrollIntoViewIfNeeded();
  const bounds = await pad.boundingBox();
  if (!bounds) throw new Error("Zone de dessin absente.");
  await page.mouse.move(bounds.x + 20, bounds.y + 24);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 75, bounds.y + 30, { steps: 4 });
  await page.mouse.move(bounds.x + 95, bounds.y + 22, { steps: 3 });
  await page.mouse.up();
  await page.getByRole("button", { name: "Utiliser cette signature" }).click();
  await expect(page.locator("[data-signature-overlay]")).toBeVisible();
  await expect(page.getByRole("button", { name: "Préparer le PDF" })).toBeEnabled();
});
