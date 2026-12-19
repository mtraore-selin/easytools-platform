import { expect, test } from "@playwright/test";
import { degrees, PDFDocument } from "pdf-lib";

test("pivote des pages individuellement et ensemble sans téléverser le PDF", async ({ page }) => {
  const document = await PDFDocument.create();
  for (const width of [400, 420, 440]) document.addPage([width, 700]);
  document.getPage(1).setRotation(degrees(90));
  const source = Buffer.from(await document.save());

  await page.goto("/fr/outils/pivoter-pages-pdf");
  await expect(page.locator("[data-ready='true']")).toBeVisible();
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.context().on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin === origin && url.pathname.startsWith("/_next/static/")
      && request.method() === "GET" && request.postData() === null) return;
    unexpected.push(`${request.method()} ${url.pathname}`);
  });

  await page.getByLabel("Choisir un fichier PDF").setInputFiles({
    name: "rapport.pdf", mimeType: "application/pdf", buffer: source,
  });
  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await workspace.getByRole("button", { name: "Tourner toutes les pages à droite" }).click();
  await workspace.getByRole("button", { name: "Tourner la page 1 à gauche" }).press("Enter");
  await expect(workspace.getByRole("status")).toHaveText("Page 1 · Rotation inchangée.");
  await workspace.getByRole("button", { name: "Tourner la page 2 à droite" }).click();
  await expect(workspace.getByRole("status")).toHaveText("Page 2 · 180°.");
  expect(await page.evaluate(() => window.document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await workspace.getByRole("button", { name: "Préparer le PDF" }).click();
  const pending = page.waitForEvent("download");
  await workspace.getByRole("link", { name: "Télécharger le PDF pivoté" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("rapport-pages-pivotees.pdf");
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(Buffer.from(chunk));
  const output = await PDFDocument.load(Buffer.concat(chunks));
  expect(output.getPages().map((entry) => [entry.getWidth(), entry.getHeight(), entry.getRotation().angle]))
    .toEqual([[400, 700, 0], [420, 700, 270], [440, 700, 90]]);
  expect(unexpected).toEqual([]);
});
