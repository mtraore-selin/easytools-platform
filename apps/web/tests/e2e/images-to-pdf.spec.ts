import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

test("assemble des JPG, PNG et WebP sur des pages A4 dans l’ordre choisi, sans téléversement", async ({ page }) => {
  await page.goto("/fr/images");
  await page.getByRole("main").getByRole("link", { name: "Convertir des images en PDF" }).click();
  const workspace = page.getByRole("region", { name: "Choisissez vos images" });
  await expect(workspace).toHaveAttribute("data-ready", "true");

  const inputs = await page.evaluate(async () => Promise.all([
    { name: "portrait.jpg", type: "image/jpeg", width: 40, height: 80, color: "red" },
    { name: "paysage.png", type: "image/png", width: 120, height: 60, color: "blue" },
    { name: "carre.webp", type: "image/webp", width: 60, height: 60, color: "green" },
  ].map(async ({ name, type, width, height, color }) => {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d")!;
    context.fillStyle = color;
    context.fillRect(0, 0, width, height);
    const blob = await canvas.convertToBlob({ type });
    return { name, mimeType: blob.type, bytes: [...new Uint8Array(await blob.arrayBuffer())] };
  })));
  expect(inputs.map(({ mimeType }) => mimeType)).toEqual(["image/jpeg", "image/png", "image/webp"]);

  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.context().on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol === "blob:") return;
    if (request.method() === "GET" && !request.postData() && url.origin === origin
      && url.pathname.startsWith("/_next/static/")) return;
    unexpected.push(`${request.method()} ${url.pathname}`);
  });
  await workspace.getByLabel("Choisir des images").setInputFiles(inputs.map(({ name, mimeType, bytes }) => ({
    name, mimeType, buffer: Buffer.from(bytes),
  })));
  await workspace.getByRole("button", { name: "Monter paysage.png" }).click();
  await expect(workspace.getByRole("listitem").first()).toContainText("paysage.png");

  const pending = page.waitForEvent("download");
  await workspace.getByRole("button", { name: "Créer et télécharger le PDF" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("images.pdf");
  const pdf = await PDFDocument.load(await readFile(await download.path()));
  expect(pdf.getPages().map((entry) => entry.getSize())).toEqual([
    { width: 841.89, height: 595.28 },
    { width: 595.28, height: 841.89 },
    { width: 595.28, height: 841.89 },
  ]);
  expect(unexpected).toEqual([]);
});
