import { expect, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

test("extrait des pages isolées et des plages dans l’ordre du PDF, sans téléversement", async ({ page }) => {
  const document = await PDFDocument.create();
  for (let index = 1; index <= 15; index += 1) document.addPage([400 + index, 700]);
  const source = Buffer.from(await document.save());

  await page.goto("/fr/outils/extraire-pages-pdf");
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
  const selection = page.getByRole("textbox", { name: "Pages à extraire" });
  const extract = page.getByRole("button", { name: "Extraire les pages" });
  await selection.fill("16");
  await expect(selection).toHaveAttribute("aria-invalid", "true");
  await expect(extract).toBeDisabled();
  await selection.fill("15, 2, 7-11, 9");
  await expect(page.getByText(/7 pages sur 15 seront extraites/)).toBeVisible();
  await extract.click();

  const pending = page.waitForEvent("download");
  await page.getByRole("link", { name: "Télécharger les pages extraites" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("rapport-pages-extraites.pdf");
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(Buffer.from(chunk));
  const output = await PDFDocument.load(Buffer.concat(chunks));
  expect(output.getPages().map((entry) => entry.getWidth())).toEqual([402, 407, 408, 409, 410, 411, 415]);
  expect(unexpected).toEqual([]);
});
