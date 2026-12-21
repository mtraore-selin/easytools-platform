import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("détoure automatiquement une image et télécharge un PNG transparent sans envoi du fichier", async ({ page }) => {
  await page.goto("/fr/outils/supprimer-arriere-plan");
  const workspace = page.getByRole("region", { name: "Choisissez une image à détourer" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  const original = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(320, 320);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#ece6da";
    context.fillRect(0, 0, 320, 320);
    const apple = context.createRadialGradient(125, 135, 8, 160, 165, 100);
    apple.addColorStop(0, "#ff6d55");
    apple.addColorStop(1, "#9d1115");
    context.fillStyle = apple;
    context.beginPath();
    context.ellipse(160, 175, 83, 89, 0, 0, 2 * Math.PI);
    context.fill();
    context.fillStyle = "#5d381c";
    context.fillRect(156, 74, 9, 30);
    context.fillStyle = "#386b31";
    context.beginPath();
    context.ellipse(178, 80, 23, 9, -.55, 0, 2 * Math.PI);
    context.fill();
    return [...new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer())];
  });

  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.context().on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol === "blob:") return;
    if (request.method() === "GET" && !request.postData() && url.origin === origin
      && (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/background-removal/"))) return;
    unexpected.push(`${request.method()} ${url.pathname}`);
  });
  await workspace.getByLabel("Choisir une image").setInputFiles({
    name: "pomme.png", mimeType: "image/png", buffer: Buffer.from(original),
  });
  await workspace.getByRole("button", { name: "Supprimer l’arrière-plan" }).click();
  const link = workspace.getByRole("link", { name: "Télécharger le PNG transparent" });
  await expect(link).toBeVisible({ timeout: 20_000 });
  const pending = page.waitForEvent("download");
  await link.click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("pomme-sans-fond.png");
  const png = await readFile(await download.path());
  const [dimensions, centerAlpha, cornerAlpha] = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(data)], { type: "image/png" }));
    try {
      const { width, height } = bitmap;
      const context = new OffscreenCanvas(width, height).getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      return [[width, height], context.getImageData(160, 175, 1, 1).data[3], context.getImageData(10, 10, 1, 1).data[3]] as const;
    } finally {
      bitmap.close();
    }
  }, [...png]);
  expect(dimensions).toEqual([320, 320]);
  expect(centerAlpha).toBeGreaterThan(220);
  expect(cornerAlpha).toBeLessThan(25);
  expect(unexpected).toEqual([]);
});
