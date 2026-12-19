import { expect, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

test("réorganise les pages au clavier et télécharge le PDF dans le nouvel ordre", async ({ page }) => {
  const document = await PDFDocument.create();
  for (const width of [400, 420, 440, 460]) document.addPage([width, 700]);

  await page.goto("/fr/outils/reorganiser-pages-pdf");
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
    name: "rapport.pdf", mimeType: "application/pdf", buffer: Buffer.from(await document.save()),
  });
  const list = page.getByRole("list", { name: "Ordre des pages" });
  await list.getByRole("button", { name: "Monter la page 2" }).press("Enter");
  await expect(list.getByRole("button", { name: "Déplacer la page 2" })).toBeFocused();
  await page.getByRole("button", { name: "Rétablir l’ordre d’origine" }).click();
  await list.getByRole("button", { name: "Monter la page 3" }).click();
  await list.getByRole("button", { name: "Déplacer la page 4" }).press("Enter");
  const position = page.getByRole("spinbutton", { name: "Nouvelle position de la page 4" });
  await expect(position).toBeFocused();
  await position.fill("5");
  await position.press("Enter");
  await expect(position).toBeVisible();
  await position.fill("1");
  await position.press("Enter");
  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await expect(workspace.getByRole("status")).toHaveText("Page 4 déplacée en position 1.");
  await expect(list.getByRole("listitem").first()).toHaveAttribute("data-page", "4");
  expect(await page.evaluate(() => window.document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.getByRole("button", { name: "Préparer le PDF" }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("link", { name: "Télécharger le PDF réorganisé" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("rapport-pages-reorganisees.pdf");
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(Buffer.from(chunk));
  const output = await PDFDocument.load(Buffer.concat(chunks));
  expect(output.getPages().map((entry) => entry.getWidth())).toEqual([460, 400, 440, 420]);
  expect(unexpected).toEqual([]);
});
