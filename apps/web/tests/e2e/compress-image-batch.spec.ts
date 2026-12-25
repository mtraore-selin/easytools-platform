import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { unzipSync } from "fflate";

test("télécharge le lot en ZIP avec le résultat compressé et l’original sans gain", async ({ page }) => {
  await page.goto("/fr/images");
  await page.getByRole("link", { name: "Compresser des images par lot" }).click();
  const editor = page.getByRole("region", { name: "Choisissez les images à compresser" });
  await expect(editor).toHaveAttribute("data-ready", "true");
  const fixture = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(160, 100);
    const context = canvas.getContext("2d")!;
    const pixels = context.createImageData(160, 100);
    let value = 123456789;
    for (let index = 0; index < pixels.data.length; index += 4) {
      value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
      pixels.data.set([value & 255, (value >>> 8) & 255, (value >>> 16) & 255, 255], index);
    }
    context.putImageData(pixels, 0, 0);
    const photo = await canvas.convertToBlob({ type: "image/png" });
    const logo = new OffscreenCanvas(1, 1);
    logo.getContext("2d")!.clearRect(0, 0, 1, 1);
    const transparent = await logo.convertToBlob({ type: "image/webp", quality: .55 });
    return {
      photo: [...new Uint8Array(await photo.arrayBuffer())],
      transparent: [...new Uint8Array(await transparent.arrayBuffer())],
    };
  });
  const uploads: string[] = [];
  page.on("request", (request) => { if (request.method() !== "GET") uploads.push(request.url()); });
  await editor.getByLabel("Choisir des images").setInputFiles([
    { name: "photo.png", mimeType: "image/png", buffer: Buffer.from(fixture.photo) },
    { name: "logo.webp", mimeType: "image/webp", buffer: Buffer.from(fixture.transparent) },
    { name: "illisible.png", mimeType: "image/png", buffer: Buffer.from("invalide") },
  ]);
  await editor.getByRole("radio", { name: "Forte" }).check();
  await editor.getByRole("button", { name: "Compresser les images" }).click();
  await expect(editor.getByRole("status")).toHaveText("ZIP prêt · 2 sur 3 incluses.");
  await expect(editor.getByText(/Original conservé/)).toBeVisible();
  await expect(editor.getByText(/Exclue du ZIP/)).toBeVisible();
  const pending = page.waitForEvent("download");
  await editor.getByRole("link", { name: "Télécharger le ZIP" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("images-compressees.zip");
  const files = unzipSync(new Uint8Array(await readFile(await download.path())));
  expect(Object.keys(files)).toEqual(["01-photo-compresse.webp", "02-logo.webp"]);
  expect(files["01-photo-compresse.webp"].length).toBeLessThan(fixture.photo.length);
  expect(Buffer.from(files["01-photo-compresse.webp"].subarray(8, 12)).toString()).toBe("WEBP");
  expect([...files["02-logo.webp"]]).toEqual(fixture.transparent);
  expect(uploads).toEqual([]);
});
