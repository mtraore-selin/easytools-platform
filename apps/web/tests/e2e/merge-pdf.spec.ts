import { expect, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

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
