import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("convertit un PNG en nuances de gris sans redimensionnement ni téléversement", async ({ page }) => {
  await page.goto("/fr/outils/image-noir-et-blanc");
  const workspace = page.getByRole("region", { name: "Choisissez une image à convertir" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  const original = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(120, 60);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "red";
    context.fillRect(0, 0, 40, 60);
    context.fillStyle = "#00ff00";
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
    name: "illustration.png", mimeType: "image/png", buffer: Buffer.from(original),
  });
  await workspace.getByRole("button", { name: "Convertir en noir et blanc" }).click();
  await expect(workspace.getByRole("img", { name: "Image en noir et blanc" })).toBeVisible();
  await workspace.getByRole("button", { name: "Avant" }).click();
  await expect(workspace.getByRole("img", { name: "Image originale" })).toBeVisible();
  await workspace.getByRole("button", { name: "Après" }).click();
  const pending = page.waitForEvent("download");
  await workspace.getByRole("link", { name: "Télécharger l’image en noir et blanc" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("illustration-noir-et-blanc.png");

  const png = await readFile(await download.path());
  const rendered = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(data)], { type: "image/png" }));
    try {
      const { width, height } = bitmap;
      const context = new OffscreenCanvas(width, height).getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      return {
        width, height,
        red: [...context.getImageData(20, 30, 1, 1).data],
        green: [...context.getImageData(60, 30, 1, 1).data],
        alpha: context.getImageData(100, 30, 1, 1).data[3],
      };
    } finally {
      bitmap.close();
    }
  }, [...png]);
  expect(rendered).toEqual({ width: 120, height: 60, red: [54, 54, 54, 255], green: [182, 182, 182, 255], alpha: 0 });
  expect(unexpected).toEqual([]);
});
