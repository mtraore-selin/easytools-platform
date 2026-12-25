import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("déplace les images au clavier et au pointeur puis télécharge le montage", async ({ page, isMobile }) => {
  await page.goto("/fr/images");
  await page.getByRole("link", { name: "Assembler deux images" }).click();
  const editor = page.getByRole("region", { name: "Choisissez deux images à assembler" });
  await expect(editor).toHaveAttribute("data-ready", "true");
  const png = await page.evaluate(async () => {
    const make = async (width: number, height: number, color: string) => {
      const canvas = new OffscreenCanvas(width, height);
      const context = canvas.getContext("2d")!;
      context.fillStyle = color;
      context.fillRect(0, 0, width, height);
      return [...new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer())];
    };
    return [await make(120, 80, "#0000ff"), await make(100, 140, "#00ff00")];
  });
  const uploads: string[] = [];
  page.on("request", (request) => { if (request.method() !== "GET") uploads.push(request.url()); });
  await editor.getByLabel("Image 1", { exact: true }).setInputFiles({
    name: "bleue.png", mimeType: "image/png", buffer: Buffer.from(png[0]),
  });
  await expect(editor.getByRole("status")).toHaveText("Ajoutez l’autre image pour voir le montage.");
  await editor.getByLabel("Image 2", { exact: true }).setInputFiles({
    name: "verte.png", mimeType: "image/png", buffer: Buffer.from(png[1]),
  });
  await expect(editor.getByText("220 × 140 px")).toBeVisible();
  await editor.getByRole("button", { name: "Vertical", exact: true }).click();
  await editor.getByRole("button", { name: "Inverser l’ordre" }).click();
  await expect(editor.getByText("120 × 220 px")).toBeVisible();
  const preview = editor.getByRole("img", { name: "Images assemblées" });
  await expect.poll(() => preview.evaluate((element) => {
    return [...(element as HTMLCanvasElement).getContext("2d")!.getImageData(42, 50, 1, 1).data];
  })).toEqual([0, 255, 0, 255]);

  const moveGreen = editor.getByRole("button", { name: "Déplacer l’image 2" });
  await moveGreen.press("Shift+ArrowRight");
  await expect(moveGreen).toHaveCSS("left", "42px");
  await moveGreen.scrollIntoViewIfNeeded();
  const box = (await moveGreen.boundingBox())!;
  const start = { x: box.x + box.width / 2, y: box.y + 35 };
  const end = { x: start.x - 10, y: start.y + 20 };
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
  await expect(editor.getByText("120 × 200 px")).toBeVisible();
  await editor.getByRole("button", { name: "Préparer le PNG" }).click();
  const pending = page.waitForEvent("download");
  await editor.getByRole("link", { name: "Télécharger le PNG" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("images-assemblees.png");
  const output = await readFile(await download.path());
  const verified = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(data)], { type: "image/png" }));
    try {
      const { width, height } = bitmap;
      const context = new OffscreenCanvas(width, height).getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      return {
        width, height,
        top: [...context.getImageData(20, 10, 1, 1).data],
        bottom: [...context.getImageData(20, 180, 1, 1).data],
        transparent: context.getImageData(1, 10, 1, 1).data[3],
      };
    } finally {
      bitmap.close();
    }
  }, [...output]);
  expect(verified).toEqual({
    width: 120, height: 200, top: [0, 255, 0, 255], bottom: [0, 0, 255, 255], transparent: 0,
  });
  const reset = editor.getByRole("button", { name: "Recentrer les images" });
  await reset.click();
  await expect(editor.getByText("120 × 220 px")).toBeVisible();
  await expect(reset).toBeDisabled();
  await expect(editor.getByRole("link", { name: "Télécharger le PNG" })).toHaveCount(0);
  expect(uploads).toEqual([]);
});
