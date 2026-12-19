import { expect, test } from "@playwright/test";
import { decodePDFRawStream, degrees, PDFArray, PDFDocument, PDFRawStream } from "pdf-lib";

function getPageCommands(document: PDFDocument, index: number): string {
  const streams = document.getPage(index).node.Contents();
  if (!(streams instanceof PDFArray)) return "";
  return streams.asArray().map((ref) => document.context.lookup(ref))
    .filter((stream) => stream instanceof PDFRawStream)
    .map((stream) => new TextDecoder().decode(decodePDFRawStream(stream).decode())).join("\n");
}

test("numérote une sélection dans l’ordre du PDF et affiche le résultat avant l’export local", async ({ page }) => {
  const document = await PDFDocument.create();
  for (const width of [400, 420, 440, 460]) document.addPage([width, 700]);
  const rotated = document.getPage(2);
  rotated.setCropBox(20, 40, 350, 600);
  rotated.setRotation(degrees(90));
  const source = Buffer.from(await document.save());

  await page.goto("/fr/outils/numeroter-pages-pdf");
  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.context().on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() !== "GET" || url.origin !== origin || !url.pathname.startsWith("/_next/static/")) {
      unexpected.push(`${request.method()} ${url.pathname}`);
    }
  });
  await workspace.getByLabel("Choisir un fichier PDF").setInputFiles({
    name: "rapport.pdf", mimeType: "application/pdf", buffer: source,
  });
  const paper = workspace.locator("[data-preview-ready='true']");
  const overlay = paper.locator(".page-number-overlay");
  await expect(overlay).toHaveText("1");
  const start = workspace.getByRole("spinbutton", { name: "Numéro de départ" });
  const prepare = workspace.getByRole("button", { name: "Préparer le PDF" });
  await start.fill("0");
  await expect(prepare).toBeDisabled();
  await start.fill("9");
  await workspace.getByRole("radio", { name: "Pages sélectionnées" }).check();
  const selection = workspace.getByRole("textbox", { name: "Pages à numéroter" });
  await selection.fill("5");
  await expect(prepare).toBeDisabled();
  await selection.fill("3-4, 1, 3");
  await workspace.getByRole("combobox", { name: "Position", exact: true }).selectOption("top-left");
  const previewPage = workspace.getByRole("combobox", { name: "Page de l’aperçu" });
  await previewPage.selectOption("2");
  await expect(paper).toBeVisible();
  await expect(overlay).toBeHidden();
  await previewPage.selectOption("3");
  await expect(overlay).toHaveText("10");

  await prepare.click();
  const pending = page.waitForEvent("download");
  const link = workspace.getByRole("link", { name: "Télécharger le PDF numéroté" });
  await link.click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("rapport-numerote.pdf");
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(Buffer.from(chunk));
  const output = await PDFDocument.load(Buffer.concat(chunks));
  const pages = output.getPages();
  expect(pages.map((entry) => [entry.getWidth(), entry.getHeight(), entry.getRotation().angle]))
    .toEqual([[400, 700, 0], [420, 700, 0], [440, 700, 90], [460, 700, 0]]);
  expect(pages[2].getCropBox()).toEqual({ x: 20, y: 40, width: 350, height: 600 });
  const commands = pages.map((_, index) => getPageCommands(output, index));
  expect(commands.map((command) => command.match(/<([\dA-F]+)> Tj/)?.[1]))
    .toEqual(["39", undefined, "3130", "3131"]);
  const matrix = commands[2].match(/([\d.e-]+) 1 -1 ([\d.e-]+) ([\d.]+) ([\d.]+) Tm/);
  expect(matrix).not.toBeNull();
  expect(Number(matrix?.[3])).toBeCloseTo(49.64);
  expect(Number(matrix?.[4])).toBeCloseTo(76);
  await start.fill("1");
  await expect(link).toBeHidden();
  expect(unexpected).toEqual([]);
});

test("masque les anciens numéros aux endroits choisis avant d’ajouter la nouvelle numérotation", async ({ page, isMobile }) => {
  const document = await PDFDocument.create();
  document.addPage([400, 450]).drawText("1/1", { x: 360, y: 20 });
  const rotated = document.addPage([450, 450]);
  rotated.setCropBox(20, 40, 350, 360);
  rotated.setRotation(degrees(90));
  rotated.drawText("1/1", { x: 30, y: 45 });
  document.addPage([400, 450]);
  await page.goto("/fr/outils/numeroter-pages-pdf");
  await page.evaluate(() => { window.document.documentElement.style.scrollBehavior = "auto"; });
  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  await workspace.getByLabel("Choisir un fichier PDF").setInputFiles({
    name: "fusion.pdf", mimeType: "application/pdf", buffer: Buffer.from(await document.save()),
  });
  const paper = workspace.locator("[data-preview-ready='true']");
  const mask = paper.locator(".page-mask-overlay");
  const startDrawing = workspace.getByRole("button", { name: "Tracer une zone sur l’aperçu" });
  await startDrawing.click();
  const drawing = paper.locator(".page-mask-drawing");
  await drawing.scrollIntoViewIfNeeded();
  const bounds = await drawing.boundingBox();
  if (!bounds) throw new Error("Aperçu introuvable.");
  const first = { x: bounds.x + .82 * bounds.width, y: bounds.y + .87 * bounds.height };
  const second = { x: bounds.x + .99 * bounds.width, y: bounds.y + .98 * bounds.height };
  if (isMobile) {
    const session = await page.context().newCDPSession(page);
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [first] });
    await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [second] });
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await session.detach();
  } else {
    await page.mouse.move(first.x, first.y);
    await page.mouse.down();
    await page.mouse.move(second.x, second.y, { steps: 4 });
    await page.mouse.up();
  }
  await expect(mask).toHaveCount(1);
  const firstZone = workspace.getByRole("group", { name: "Zone 1", exact: true });
  const firstSelection = firstZone.getByRole("textbox", { name: "Pages à masquer" });
  await expect(firstSelection).toHaveValue("1");
  const prepare = workspace.getByRole("button", { name: "Préparer le PDF" });
  await firstSelection.fill("4");
  await expect(prepare).toBeDisabled();
  await firstSelection.fill("1");

  const previewPage = workspace.getByRole("combobox", { name: "Page de l’aperçu" });
  await previewPage.selectOption("2");
  await expect(paper).toBeVisible();
  await expect(mask).toHaveCount(0);
  const add = workspace.getByRole("button", { name: "Ajouter une zone réglable" });
  await add.press("Enter");
  const secondZone = workspace.getByRole("group", { name: "Zone 2", exact: true });
  await expect(secondZone.getByRole("textbox", { name: "Pages à masquer" })).toHaveValue("2");
  await expect(mask).toHaveCount(1);
  await previewPage.selectOption("3");
  await expect(paper).toBeVisible();
  await expect(mask).toHaveCount(0);
  await add.click();
  await expect(mask).toHaveCount(1);
  await workspace.getByRole("button", { name: "Supprimer la zone 3" }).click();
  await expect(mask).toHaveCount(0);

  await prepare.click();
  const pending = page.waitForEvent("download");
  await workspace.getByRole("link", { name: "Télécharger le PDF numéroté" }).click();
  const download = await pending;
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(Buffer.from(chunk));
  const output = await PDFDocument.load(Buffer.concat(chunks));
  const commands = output.getPages().map((_, index) => getPageCommands(output, index));
  expect(commands[0]).toMatch(/<312F31> Tj[\s\S]*?1 1 1 rg[\s\S]*?<31> Tj/);
  expect(commands[1]).toMatch(/<312F31> Tj[\s\S]*?1 1 1 rg[\s\S]*?<32> Tj/);
  expect(commands[1]).toContain("1 0 0 1 366.5 353.2 cm");
  expect(commands[2]).not.toContain("1 1 1 rg");
  expect(commands[2]).toContain("<33> Tj");
});
