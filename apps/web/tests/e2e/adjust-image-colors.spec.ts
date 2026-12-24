import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("ajuste les couleurs en direct et exporte l’image sans téléversement", async ({ page }) => {
  await page.goto("/fr/images");
  await page.getByRole("link", { name: "Ajuster les couleurs d’une image" }).click();
  const editor = page.getByRole("region", { name: "Choisissez une image à ajuster" });
  await expect(editor).toHaveAttribute("data-ready", "true");
  const png = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(120, 80);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "rgb(160 80 40)";
    context.fillRect(0, 0, 60, 80);
    return [...new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer())];
  });
  const uploads: string[] = [];
  page.on("request", (request) => { if (request.method() !== "GET") uploads.push(request.url()); });
  await editor.getByLabel("Choisir une image").setInputFiles({
    name: "photo.png", mimeType: "image/png", buffer: Buffer.from(png),
  });

  const apply = editor.getByRole("button", { name: "Appliquer les réglages" });
  const brightness = editor.getByRole("slider", { name: "Luminosité" });
  const saturation = editor.getByRole("slider", { name: "Saturation" });
  await expect(apply).toBeDisabled();
  await brightness.fill("50");
  await saturation.press("Home");
  const canvas = editor.getByRole("img", { name: "Image aux couleurs ajustées" });
  await expect.poll(() => canvas.evaluate((element) => {
    const canvas = element as HTMLCanvasElement;
    return [...canvas.getContext("2d")!.getImageData(10, 10, 1, 1).data];
  })).toEqual([174, 174, 174, 255]);
  await editor.getByRole("button", { name: "Avant" }).click();
  await expect(editor.getByRole("img", { name: "Image originale" })).toBeVisible();
  await editor.getByRole("button", { name: "Après" }).click();

  await apply.click();
  const downloadLink = editor.getByRole("link", { name: "Télécharger l’image aux couleurs ajustées" });
  const pending = page.waitForEvent("download");
  await downloadLink.click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("photo-couleurs-ajustees.png");
  const output = await readFile(await download.path());
  const verified = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(data)], { type: "image/png" }));
    try {
      const { width, height } = bitmap;
      const context = new OffscreenCanvas(width, height).getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      return {
        width, height,
        adjusted: [...context.getImageData(10, 10, 1, 1).data],
        transparent: context.getImageData(90, 40, 1, 1).data[3],
      };
    } finally {
      bitmap.close();
    }
  }, [...output]);
  expect(verified).toEqual({ width: 120, height: 80, adjusted: [174, 174, 174, 255], transparent: 0 });
  await editor.getByRole("button", { name: "Réinitialiser les couleurs" }).click();
  await expect(apply).toBeDisabled();
  await expect(downloadLink).toHaveCount(0);
  expect(uploads).toEqual([]);
});
