import { expect, test } from "@playwright/test";

test("convertit un PNG transparent en JPG sur fond blanc sans téléversement", async ({ page }) => {
  await page.goto("/fr/outils/png-en-jpg");
  await expect(page.getByRole("link", { name: "EasyImage", exact: true })).toHaveAttribute("aria-current", "true");
  const workspace = page.getByRole("region", { name: "Choisissez une image PNG" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 120;
    canvas.height = 60;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#ff0000";
    context.fillRect(0, 0, 60, 60);
    return canvas.toDataURL("image/png");
  });
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() === "GET" && !request.postData() && url.origin === origin
      && (url.pathname.startsWith("/_next/static/") || url.protocol === "blob:")) return;
    unexpected.push(`${request.method()} ${url.pathname}`);
  });
  await workspace.getByLabel("Choisir un fichier PNG").setInputFiles({
    name: "logo.PNG", mimeType: "image/png", buffer: Buffer.from(png.split(",")[1], "base64"),
  });
  await expect(workspace.getByText("120 × 60 px")).toBeVisible();
  const pending = page.waitForEvent("download");
  await workspace.getByRole("link", { name: "Télécharger le JPG" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("logo.jpg");
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(Buffer.from(chunk));
  const jpeg = Buffer.concat(chunks);
  expect([...jpeg.subarray(0, 3)]).toEqual([255, 216, 255]);
  const [red, white] = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(data)], { type: "image/jpeg" }));
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d")!;
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    return [[...context.getImageData(25, 30, 1, 1).data], [...context.getImageData(95, 30, 1, 1).data]];
  }, [...jpeg]);
  expect(red[0]).toBeGreaterThan(240);
  expect(red[1] + red[2]).toBeLessThan(20);
  expect(white.every((value) => value >= 250)).toBe(true);
  expect(unexpected).toEqual([]);
});
