import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("prévisualise le filigrane avant d’exporter un PNG local à la taille d’origine", async ({ page }) => {
  await page.goto("/fr/images");
  await page.getByRole("link", { name: "Ajouter un filigrane à une image" }).click();
  const editor = page.getByRole("region", { name: "Choisissez une image" });
  await expect(editor).toHaveAttribute("data-ready", "true");
  const png = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(240, 140);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#0074ff";
    context.fillRect(0, 0, 8, 8);
    return [...new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer())];
  });
  const uploads: string[] = [];
  page.on("request", (request) => { if (request.method() !== "GET") uploads.push(request.url()); });
  await editor.getByLabel("Choisir une image").setInputFiles({
    name: "photo.png", mimeType: "image/png", buffer: Buffer.from(png),
  });
  const button = editor.getByRole("button", { name: "Préparer le PNG" });
  await expect(button).toBeDisabled();
  await editor.getByRole("textbox", { name: "Texte du filigrane" }).fill("© Équipe");
  await editor.getByRole("combobox", { name: "Position" }).selectOption("center");
  await editor.getByRole("slider", { name: "Opacité" }).press("Home");
  await expect(editor.getByRole("slider", { name: "Opacité" })).toHaveAttribute("aria-valuetext", "10 %");
  const preview = editor.getByRole("img", { name: "Aperçu du filigrane" });
  await expect.poll(() => preview.evaluate((element) => {
    const canvas = element as HTMLCanvasElement;
    const pixels = canvas.getContext("2d")!.getImageData(60, 55, 120, 30).data;
    return pixels.some((channel, index) => index % 4 === 3 && channel > 0);
  })).toBe(true);

  await button.click();
  const pending = page.waitForEvent("download");
  await editor.getByRole("link", { name: "Télécharger le PNG" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("photo-filigrane.png");
  const output = await readFile(await download.path());
  const verified = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(data)], { type: "image/png" }));
    try {
      const { width, height } = bitmap;
      const context = new OffscreenCanvas(width, height).getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      const center = context.getImageData(60, 55, 120, 30).data;
      const alpha = center.filter((_, index) => index % 4 === 3);
      return {
        width, height, ink: Math.max(...alpha),
        original: [...context.getImageData(3, 3, 1, 1).data],
        transparent: context.getImageData(width - 1, height - 1, 1, 1).data[3],
      };
    } finally {
      bitmap.close();
    }
  }, [...output]);
  expect(verified).toMatchObject({ width: 240, height: 140, original: [0, 116, 255, 255], transparent: 0 });
  expect(verified.ink).toBeGreaterThan(0);
  expect(verified.ink).toBeLessThan(60);
  expect(uploads).toEqual([]);
});
