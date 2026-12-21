import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("convertit un WebP en PNG en préservant la transparence et sans téléversement", async ({ page }) => {
  await page.goto("/fr/images");
  await page.getByRole("main").getByRole("link", { name: "Convertir un WebP en PNG" }).click();
  const workspace = page.getByRole("region", { name: "Choisissez une image WebP" });
  await expect(workspace).toHaveAttribute("data-ready", "true");

  const webp = await page.evaluate(() => {
    const canvas = new OffscreenCanvas(120, 60);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#ff0000";
    context.fillRect(0, 0, 60, 60);
    return canvas.convertToBlob({ type: "image/webp", quality: .95 }).then(async (blob) => ({
      mimeType: blob.type,
      bytes: [...new Uint8Array(await blob.arrayBuffer())],
    }));
  });
  expect(webp.mimeType).toBe("image/webp");

  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol === "blob:") return;
    if (request.method() === "GET" && !request.postData() && url.origin === origin
      && url.pathname.startsWith("/_next/static/")) return;
    unexpected.push(`${request.method()} ${url.pathname}`);
  });

  await workspace.getByLabel("Choisir un fichier WebP").setInputFiles({
    name: "logo.WEBP", mimeType: webp.mimeType, buffer: Buffer.from(webp.bytes),
  });
  await expect(workspace.getByText("120 × 60 px")).toBeVisible();
  const pending = page.waitForEvent("download");
  await workspace.getByRole("link", { name: "Télécharger le PNG" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("logo.png");
  const png = await readFile(await download.path());
  expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);

  const [red, transparent] = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(data)], { type: "image/png" }));
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d")!;
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    return [[...context.getImageData(25, 30, 1, 1).data], [...context.getImageData(95, 30, 1, 1).data]];
  }, [...png]);
  expect(red[0]).toBeGreaterThan(240);
  expect(red[3]).toBe(255);
  expect(transparent[3]).toBe(0);
  expect(unexpected).toEqual([]);
});
