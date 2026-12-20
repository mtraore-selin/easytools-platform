import { expect, test } from "@playwright/test";
import { PDFDocument, rgb } from "pdf-lib";

async function fixture(revised: boolean) {
  const pdf = await PDFDocument.create();
  pdf.addPage([300, 400]).drawText("Page identique", { x: 30, y: 300 });
  pdf.addPage([300, 400]).drawRectangle({
    x: 90, y: 160, width: 90, height: 80, color: revised ? rgb(0, .4, .8) : rgb(.8, 0, 0),
  });
  if (revised) pdf.addPage([300, 400]).drawText("Nouvelle page");
  return Buffer.from(await pdf.save());
}

test("repère une page modifiée et une page absente, puis surligne le changement", async ({ page }) => {
  await page.goto("/fr/outils/comparer-pdf");
  const workspace = page.getByRole("region", { name: "Choisissez deux PDF" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() === "GET" && url.origin === origin && url.pathname.startsWith("/_next/static/")) return;
    unexpected.push(`${request.method()} ${url.pathname}`);
  });
  await workspace.getByLabel("PDF original").setInputFiles({
    name: "original.pdf", mimeType: "application/pdf", buffer: await fixture(false),
  });
  const compare = workspace.getByRole("button", { name: "Comparer les PDF" });
  await expect(compare).toBeDisabled();
  await workspace.getByLabel("PDF révisé").setInputFiles({
    name: "revu.pdf", mimeType: "application/pdf", buffer: await fixture(true),
  });
  await compare.click();
  await expect(workspace.getByText("2 pages avec des différences visibles.")).toBeVisible();
  const select = workspace.getByRole("combobox", { name: "Page à afficher" });
  await expect(select).toHaveValue("2");
  await expect(select.locator("option").allTextContents()).resolves.toEqual([
    "Page 1 · Aucune différence visible", "Page 2 · Page modifiée", "Page 3 · Absente de l’original",
  ]);
  const mask = workspace.locator(".compare-overlay");
  await expect(mask).toBeVisible();
  expect(await mask.evaluate((canvas: HTMLCanvasElement) => {
    const context = canvas.getContext("2d")!;
    return [context.getImageData(100, 200, 1, 1).data[3], context.getImageData(10, 10, 1, 1).data[3]];
  })).toEqual([180, 0]);
  await workspace.getByRole("checkbox", { name: "Surligner les différences en rose" }).uncheck();
  await expect(mask).toBeHidden();
  await select.selectOption("3");
  await expect(workspace.getByText("Cette page est absente.")).toBeVisible();
  await expect(workspace.getByRole("img", { name: "Aperçu de la page révisée" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(unexpected).toEqual([]);
});
