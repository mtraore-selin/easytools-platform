import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { unzipSync } from "fflate";
import { degrees, PDFDocument, rgb } from "pdf-lib";

async function samplePdf() {
  const pdf = await PDFDocument.create();
  for (const [width, height, color] of [
    [60, 50, rgb(1, 0, 0)],
    [80, 40, rgb(0, 1, 0)],
    [50, 80, rgb(0, 0, 1)],
  ] as const) {
    const page = pdf.addPage([width, height]);
    page.drawRectangle({ width, height, color });
    if (width === 80) page.setRotation(degrees(90));
  }
  return { name: "rapport.pdf", mimeType: "application/pdf", buffer: Buffer.from(await pdf.save()) };
}

test("rend les pages choisies dans l’ordre du PDF, respecte la rotation et les regroupe en ZIP local", async ({ page }) => {
  await page.goto("/fr/pdf");
  await page.getByRole("main").getByRole("link", { name: "Convertir les pages PDF en images" }).click();
  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.context().on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol === "blob:") return;
    if (request.method() === "GET" && !request.postData() && url.origin === origin
      && url.pathname.startsWith("/_next/static/")) return;
    unexpected.push(`${request.method()} ${url.pathname}`);
  });
  await workspace.getByLabel("Choisir un fichier PDF").setInputFiles(await samplePdf());
  await workspace.getByLabel("Pages à convertir").fill("3, 2");
  const pending = page.waitForEvent("download");
  await workspace.getByRole("button", { name: "Convertir et télécharger" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("rapport-pages.zip");
  const files = unzipSync(await readFile(await download.path()));
  expect(Object.keys(files)).toEqual(["page-002.png", "page-003.png"]);
  const renders = await page.evaluate(async (images) => Promise.all(images.map(async (data) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(data)], { type: "image/png" }));
    try {
      const { width, height } = bitmap;
      const context = new OffscreenCanvas(width, height).getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      return { width, height, pixel: [...context.getImageData(10, 10, 1, 1).data] };
    } finally {
      bitmap.close();
    }
  })), Object.values(files).map((bytes) => [...bytes]));
  expect(renders).toEqual([
    { width: 80, height: 160, pixel: [0, 255, 0, 255] },
    { width: 100, height: 160, pixel: [0, 0, 255, 255] },
  ]);
  expect(unexpected).toEqual([]);
});

test("corrige une sélection invalide et télécharge une page seule directement en JPG", async ({ page }) => {
  await page.goto("/fr/outils/pdf-en-images");
  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  await workspace.getByLabel("Choisir un fichier PDF").setInputFiles(await samplePdf());
  const pages = workspace.getByLabel("Pages à convertir");
  const action = workspace.getByRole("button", { name: "Convertir et télécharger" });
  await pages.fill("4");
  await action.click();
  await expect(workspace.getByRole("alert")).toContainText("entre 1 et 3");
  await pages.fill("1");
  await workspace.getByLabel("Format de sortie").selectOption("jpg");
  const pending = page.waitForEvent("download");
  await action.click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("rapport-page-001.jpg");
  const jpeg = await readFile(await download.path());
  expect([...jpeg.subarray(0, 3)]).toEqual([255, 216, 255]);
});
