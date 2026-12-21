import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("sélectionne une zone sur l’aperçu, ajuste sa taille et télécharge les pixels d’origine", async ({ page, isMobile }) => {
  await page.goto("/fr/images");
  await page.getByRole("main").getByRole("link", { name: "Recadrer une image" }).click();
  const workspace = page.getByRole("region", { name: "Choisissez une image à recadrer" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  const png = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(120, 80);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#ff0000";
    context.fillRect(0, 0, 60, 80);
    context.fillStyle = "#00ff00";
    context.fillRect(60, 0, 40, 80);
    return [...new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer())];
  });
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET" || request.postData()) writes.push(request.url());
  });
  await workspace.getByLabel("Choisir une image").setInputFiles({
    name: "photo.png", mimeType: "image/png", buffer: Buffer.from(png),
  });
  const preview = workspace.getByRole("img", { name: "Image à recadrer" });
  await expect(preview).toBeVisible();
  const bounds = (await preview.boundingBox())!;
  const start = { x: bounds.x + bounds.width * .95, y: bounds.y + bounds.height * .75 };
  const end = { x: bounds.x + bounds.width * .5, y: bounds.y + bounds.height * .25 };
  if (isMobile) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [start] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [end] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
  } else {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y);
    await page.mouse.up();
  }

  await expect(workspace.getByRole("spinbutton", { name: "Depuis la gauche" })).toHaveValue("60");
  await expect(workspace.getByRole("spinbutton", { name: "Depuis le haut" })).toHaveValue("20");
  await expect(workspace.getByRole("spinbutton", { name: "Hauteur" })).toHaveValue("40");
  const width = workspace.getByRole("spinbutton", { name: "Largeur" });
  await width.fill("50");
  await width.press("Enter");
  await workspace.getByRole("button", { name: "Recadrer l’image" }).click();
  const pending = page.waitForEvent("download");
  await workspace.getByRole("link", { name: "Télécharger le PNG recadré" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("photo-recadree.png");
  const output = await readFile(await download.path());
  const pixels = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(data)], { type: "image/png" }));
    try {
      const { width, height } = bitmap;
      const context = new OffscreenCanvas(width, height).getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      return {
        width, height,
        first: [...context.getImageData(0, 0, 1, 1).data],
        last: [...context.getImageData(width - 1, height - 1, 1, 1).data],
      };
    } finally {
      bitmap.close();
    }
  }, [...output]);
  expect(pixels).toEqual({ width: 50, height: 40, first: [0, 255, 0, 255], last: [0, 0, 0, 0] });
  await workspace.getByRole("button", { name: "Réinitialiser la zone" }).click();
  await expect(workspace.getByRole("button", { name: "Recadrer l’image" })).toBeDisabled();
  expect(writes).toEqual([]);
});
