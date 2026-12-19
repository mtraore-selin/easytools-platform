import { expect, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

test("retire les pages sélectionnées sans téléverser le fichier", async ({ page }) => {
  const document = await PDFDocument.create();
  for (const width of [400, 420, 440, 460, 480, 500, 520, 540]) document.addPage([width, 700]);
  const source = Buffer.from(await document.save());

  await page.goto("/fr/outils/supprimer-pages-pdf");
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
    name: "dossier.pdf", mimeType: "application/pdf", buffer: source,
  });
  const input = page.getByRole("textbox", { name: "Pages à supprimer" });
  const remove = page.getByRole("button", { name: "Supprimer les pages" });
  await input.fill("1-8");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(remove).toBeDisabled();
  await input.fill("2, 5-7");
  await expect(page.getByText(/4 pages sur 8 seront supprimées/)).toBeVisible();
  await remove.click();
  const pending = page.waitForEvent("download");
  await page.getByRole("link", { name: "Télécharger le PDF modifié" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("dossier-pages-supprimees.pdf");
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(Buffer.from(chunk));
  const output = await PDFDocument.load(Buffer.concat(chunks));
  expect(output.getPages().map((entry) => entry.getWidth())).toEqual([400, 440, 460, 540]);
  expect(unexpected).toEqual([]);
});
