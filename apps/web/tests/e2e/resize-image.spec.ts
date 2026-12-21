import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("redimensionne un PNG proportionnellement, en gardant la transparence et sans téléversement", async ({ page }) => {
  await page.goto("/fr/images");
  await page.getByRole("main").getByRole("link", { name: "Redimensionner une image" }).click();
  const workspace = page.getByRole("region", { name: "Choisissez une image à redimensionner" });
  await expect(workspace).toHaveAttribute("data-ready", "true");

  const png = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(160, 100);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "red";
    context.fillRect(0, 0, 80, 100);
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
    name: "logo.png", mimeType: "image/png", buffer: Buffer.from(png),
  });
  const width = workspace.getByLabel("Largeur (px)");
  const height = workspace.getByLabel("Hauteur (px)");
  await expect(width).toHaveValue("160");
  await expect(height).toHaveValue("100");
  const action = workspace.getByRole("button", { name: "Redimensionner l’image" });
  await width.fill("8193");
  await action.click();
  await expect(workspace.getByRole("alert")).toContainText("8 192 pixels");
  await height.fill("50");
  await expect(width).toHaveValue("80");
  await action.click();
  await expect(workspace.getByText("80 × 50 px", { exact: true })).toBeVisible();
  const pending = page.waitForEvent("download");
  await workspace.getByRole("link", { name: "Télécharger l’image redimensionnée" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("logo-80x50.png");
  const result = await readFile(await download.path());
  expect([...result.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);

  const rendered = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(data)], { type: "image/png" }));
    try {
      const { width, height } = bitmap;
      const context = new OffscreenCanvas(width, height).getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      return { width, height, red: [...context.getImageData(10, 25, 1, 1).data], alpha: context.getImageData(70, 25, 1, 1).data[3] };
    } finally {
      bitmap.close();
    }
  }, [...result]);
  expect(rendered).toEqual({ width: 80, height: 50, red: [255, 0, 0, 255], alpha: 0 });
  expect(unexpected).toEqual([]);
});
