import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("prévisualise le contraste en direct puis exporte le PNG sans envoi du fichier", async ({ page }) => {
  await page.goto("/fr/outils/ameliorer-image");
  const workspace = page.getByRole("region", { name: "Choisissez une image à améliorer" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  const original = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(120, 60);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#404040";
    context.fillRect(0, 0, 40, 60);
    context.fillStyle = "#c0c0c0";
    context.fillRect(40, 0, 40, 60);
    return [...new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer())];
  });
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.context().on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol === "blob:") return;
    if (request.method() === "GET" && !request.postData() && url.origin === origin
      && url.pathname.startsWith("/_next/static/")) return;
    unexpected.push(`${request.method()} ${url.pathname}`);
  });
  await workspace.getByLabel("Choisir une image").setInputFiles({
    name: "essai.png", mimeType: "image/png", buffer: Buffer.from(original),
  });
  const preview = workspace.getByRole("img", { name: "Image améliorée" });
  await expect(preview).toBeVisible();
  const darkPixel = () => preview.evaluate((element: HTMLCanvasElement) => element.getContext("2d")!.getImageData(20, 30, 1, 1).data[0]);
  await workspace.getByRole("slider", { name: "Contraste" }).press("End");
  await expect.poll(darkPixel).toBe(32);
  await expect(workspace.getByRole("link", { name: "Télécharger l’image améliorée" })).toHaveCount(0);
  await workspace.getByRole("button", { name: "Avant" }).click();
  const before = workspace.getByRole("img", { name: "Image originale" });
  await expect.poll(() => before.evaluate((element: HTMLCanvasElement) =>
    element.getContext("2d")!.getImageData(20, 30, 1, 1).data[0])).toBe(64);
  await workspace.getByRole("button", { name: "Après" }).click();
  await expect.poll(darkPixel).toBe(32);
  await workspace.getByRole("button", { name: "Appliquer les réglages" }).click();
  const pending = page.waitForEvent("download");
  await workspace.getByRole("link", { name: "Télécharger l’image améliorée" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("essai-amelioree.png");
  const png = await readFile(await download.path());
  const output = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(data)], { type: "image/png" }));
    try {
      const { width, height } = bitmap;
      const context = new OffscreenCanvas(width, height).getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      return {
        width, height,
        dark: context.getImageData(20, 30, 1, 1).data[0],
        light: context.getImageData(60, 30, 1, 1).data[0],
        alpha: context.getImageData(100, 30, 1, 1).data[3],
      };
    } finally {
      bitmap.close();
    }
  }, [...png]);
  expect(output).toEqual({ width: 120, height: 60, dark: 32, light: 224, alpha: 0 });
  expect(unexpected).toEqual([]);
});
