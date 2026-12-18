import type { Download } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

async function makePdf(widths: readonly number[]): Promise<Buffer> {
  const document = await PDFDocument.create();
  for (const width of widths) document.addPage([width, 700]);
  return Buffer.from(await document.save());
}

async function readPdf(download: Download): Promise<PDFDocument> {
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return PDFDocument.load(Buffer.concat(chunks));
}

test("divise un PDF en deux sans l'envoyer au réseau", async ({ page }) => {
  const unexpectedRequests: string[] = [];
  let fileSelected = false;
  page.context().on("request", (request) => {
    if (!fileSelected) return;
    const url = new URL(request.url());
    const isStaticAsset = url.origin === new URL(page.url()).origin
      && url.pathname.startsWith("/_next/static/")
      && request.method() === "GET"
      && request.postData() === null;
    if (!isStaticAsset) unexpectedRequests.push(`${request.method()} ${request.url()}`);
  });

  await page.goto("/fr/outils/diviser-pdf");
  await expect(page.locator("[data-ready='true']")).toBeVisible();
  fileSelected = true;
  await page.getByLabel(/choisir un fichier pdf/i).setInputFiles({
    name: "dossier.pdf",
    mimeType: "application/pdf",
    buffer: await makePdf([400, 500, 600, 700]),
  });
  await expect(page.getByRole("spinbutton", { name: /couper après la page/i })).toHaveValue("2");
  await page.getByRole("button", { name: /diviser le pdf/i }).click();
  await expect(page.getByText(/division terminée/i)).toBeVisible();

  const buttons = page.getByRole("button", { name: /télécharger la partie/i });
  await expect(buttons).toHaveCount(2);
  const firstDownloadPromise = page.waitForEvent("download");
  await buttons.nth(0).click();
  const firstDownload = await firstDownloadPromise;
  const secondDownloadPromise = page.waitForEvent("download");
  await buttons.nth(1).click();
  const secondDownload = await secondDownloadPromise;

  expect(firstDownload.suggestedFilename()).toBe("dossier-pages-1-2.pdf");
  expect(secondDownload.suggestedFilename()).toBe("dossier-pages-3-4.pdf");
  const first = await readPdf(firstDownload);
  const second = await readPdf(secondDownload);
  expect(first.getPages().map((pdfPage) => pdfPage.getWidth())).toEqual([400, 500]);
  expect(second.getPages().map((pdfPage) => pdfPage.getWidth())).toEqual([600, 700]);
  expect(unexpectedRequests).toEqual([]);
});
