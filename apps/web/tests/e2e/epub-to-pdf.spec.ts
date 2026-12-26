import { expect, test } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { sampleEpub } from "../fixtures/epub";

test("ouvre EasyConvert et imprime les chapitres A4 dans l’ordre sans téléverser le livre", async ({ page }, testInfo) => {
  if (testInfo.project.name === "mobile") await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/");
  const modules = page.getByRole("navigation", { name: "Modules EasyTools" });
  const convert = modules.getByRole("link", { name: "EasyConvert" });
  await expect(convert).toBeInViewport({ ratio: 1 });
  await convert.click();
  await expect(convert).toHaveAttribute("aria-current", "page");
  await page.getByRole("searchbox", { name: "Rechercher un outil" }).fill("livre epub");
  await page.getByRole("link", { name: /Convertir un EPUB en PDF/ }).click();
  await expect(convert).toHaveAttribute("aria-current", "true");
  const workspace = page.getByRole("region", { name: "Choisissez votre EPUB" });
  await expect(workspace).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  const unexpected: string[] = [];
  const origin = new URL(page.url()).origin;
  page.on("request", (request) => {
    if (request.method() !== "GET" || new URL(request.url()).origin !== origin) unexpected.push(request.url());
  });
  await workspace.getByLabel("Choisir un fichier EPUB").setInputFiles({
    name: "balade.epub", mimeType: "application/epub+zip", buffer: Buffer.from(sampleEpub()),
  });
  await expect(workspace.getByRole("status")).toHaveText("Aperçu prêt pour l’impression.");
  const book = page.getByRole("article", { name: "Une balade à Lyon" });
  await expect(book.getByRole("heading", { name: "Le départ" })).toBeVisible();
  await expect(book.getByRole("heading", { name: "Le retour" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));

  await page.evaluate(() => { window.print = () => document.body.setAttribute("data-test-print", "true"); });
  await workspace.getByRole("button", { name: "Enregistrer en PDF" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-test-print", "true");

  const bytes = await page.pdf({ preferCSSPageSize: true });
  const reader = getDocument({ data: Uint8Array.from(bytes), useSystemFonts: true });
  try {
    const pdf = await reader.promise;
    const first = await pdf.getPage(1);
    expect(first.getViewport({ scale: 1 }).width).toBeCloseTo(595, 0);
    const content = await first.getTextContent();
    const text = content.items.map((item) => "str" in item ? item.str : "").join(" ");
    expect(text).toMatch(/Une balade à Lyon.*Le départ.*la Saône.*Le retour.*place est éclairée/);
    expect(text).not.toMatch(/Choisissez votre EPUB|Contenu ignoré/);
  } finally {
    await reader.destroy();
  }
  expect(unexpected).toEqual([]);
});
