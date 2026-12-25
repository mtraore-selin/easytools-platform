import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("ajoute une bordure en dehors de l’image et préserve le centre transparent", async ({ page }) => {
  await page.goto("/fr/images");
  await page.getByRole("link", { name: "Ajouter une bordure à une image" }).click();
  const editor = page.getByRole("region", { name: "Choisissez une image à encadrer" });
  await expect(editor).toHaveAttribute("data-ready", "true");
  const png = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(120, 80);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#0074ff";
    context.fillRect(0, 0, 40, 80);
    return [...new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer())];
  });
  const uploads: string[] = [];
  page.on("request", (request) => { if (request.method() !== "GET") uploads.push(request.url()); });
  await editor.getByLabel("Choisir une image").setInputFiles({
    name: "photo.png", mimeType: "image/png", buffer: Buffer.from(png),
  });
  await editor.getByRole("slider", { name: "Épaisseur" }).fill("6");
  await editor.getByLabel("Couleur").fill("#2468ac");
  const preview = editor.getByRole("img", { name: "Image avec bordure" });
  await expect(editor.getByText("132 × 92 px")).toBeVisible();
  await expect.poll(() => preview.evaluate((element) => {
    return [...(element as HTMLCanvasElement).getContext("2d")!.getImageData(1, 1, 1, 1).data];
  })).toEqual([36, 104, 172, 255]);
  await editor.getByRole("button", { name: "Préparer le PNG" }).click();
  const pending = page.waitForEvent("download");
  await editor.getByRole("link", { name: "Télécharger le PNG" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("photo-bordure.png");
  const output = await readFile(await download.path());
  const checked = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(data)], { type: "image/png" }));
    try {
      const { width, height } = bitmap;
      const context = new OffscreenCanvas(width, height).getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      return {
        width, height,
        border: [...context.getImageData(130, 45, 1, 1).data],
        original: [...context.getImageData(6, 6, 1, 1).data],
        transparent: context.getImageData(100, 40, 1, 1).data[3],
      };
    } finally {
      bitmap.close();
    }
  }, [...output]);
  expect(checked).toEqual({ width: 132, height: 92, border: [36, 104, 172, 255], original: [0, 116, 255, 255], transparent: 0 });
  expect(uploads).toEqual([]);
});
