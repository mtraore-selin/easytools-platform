import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("compresse un PNG en WebP sans changer ses dimensions ni téléverser le fichier", async ({ page }) => {
  await page.goto("/fr/images");
  await page.getByRole("main").getByRole("link", { name: "Compresser une image" }).click();
  const workspace = page.getByRole("region", { name: "Choisissez une image à compresser" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  const original = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(160, 100);
    const context = canvas.getContext("2d")!;
    const pixels = context.createImageData(160, 100);
    let value = 123456789;
    for (let y = 0; y < 100; y++) {
      for (let x = 0; x < 128; x++) {
        const index = (y * 160 + x) * 4;
        value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
        pixels.data.set([value & 255, (value >>> 8) & 255, (value >>> 16) & 255, 255], index);
      }
    }
    context.putImageData(pixels, 0, 0);
    return [...new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer())];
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
  await workspace.getByRole("radio", { name: "Forte" }).check();
  await workspace.getByRole("button", { name: "Compresser l’image" }).click();
  await expect(workspace.getByRole("heading", { name: /% de réduction/ })).toBeVisible();
  const pending = page.waitForEvent("download");
  await workspace.getByRole("link", { name: "Télécharger l’image compressée" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("essai-compresse.webp");
  const result = await readFile(await download.path());
  expect(result.length).toBeLessThan(original.length);
  expect(result.subarray(8, 12).toString()).toBe("WEBP");
  const rendered = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(data)], { type: "image/webp" }));
    try {
      const { width, height } = bitmap;
      const context = new OffscreenCanvas(width, height).getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      return { width, height, alpha: context.getImageData(145, 50, 1, 1).data[3] };
    } finally {
      bitmap.close();
    }
  }, [...result]);
  expect(rendered).toEqual({ width: 160, height: 100, alpha: 0 });
  expect(unexpected).toEqual([]);
});
