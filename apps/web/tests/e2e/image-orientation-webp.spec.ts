import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

async function fixture(page: Page, mime: "image/png" | "image/jpeg") {
  const bytes = await page.evaluate(async (type) => {
    const canvas = new OffscreenCanvas(120, 80);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#ff0000";
    context.fillRect(0, 0, 60, 40);
    context.fillStyle = "#0000ff";
    context.fillRect(60, 0, 60, 40);
    context.fillStyle = "#00ff00";
    context.fillRect(0, 40, 60, 40);
    return [...new Uint8Array(await (await canvas.convertToBlob({ type })).arrayBuffer())];
  }, mime);
  return { name: mime === "image/png" ? "photo.png" : "photo.jpeg", mimeType: mime, buffer: Buffer.from(bytes) };
}

async function inspectImage(page: Page, bytes: Buffer) {
  return page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(data)]));
    try {
      const { width, height } = bitmap;
      const context = new OffscreenCanvas(width, height).getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      return {
        width, height,
        topLeft: [...context.getImageData(10, 10, 1, 1).data],
        bottomRight: [...context.getImageData(width - 10, height - 10, 1, 1).data],
      };
    } finally {
      bitmap.close();
    }
  }, [...bytes]);
}

test("fait pivoter puis retourne l’image, avec le même résultat à l’écran et dans le PNG", async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/fr/images");
  await page.getByRole("main").getByRole("link", { name: "Pivoter ou retourner une image" }).click();
  const editor = page.getByRole("region", { name: "Choisissez une image à orienter" });
  await expect(editor).toHaveAttribute("data-ready", "true");
  const image = await fixture(page, "image/png");
  const writes: string[] = [];
  page.on("request", (request) => { if (request.method() !== "GET") writes.push(request.url()); });
  await editor.getByLabel("Choisir une image").setInputFiles(image);
  const preview = editor.getByRole("img", { name: "Image orientée" });
  await expect(preview).toBeVisible();
  const controls = editor.getByRole("group", { name: "Orientation de l’image" });
  const rotate = controls.getByRole("button", { name: "Pivoter à droite" });
  await expect(rotate.locator("svg")).toBeVisible();
  await rotate.press("Enter");
  await expect(rotate.getByText("Pivoter à droite")).toBeVisible();
  const flip = controls.getByRole("button", { name: "Retourner horizontalement" });
  await flip.click();
  await expect(flip).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(editor.getByRole("status")).toHaveText("80 × 120 px");
  await expect.poll(() => preview.evaluate((element) => {
    return [...(element as HTMLCanvasElement).getContext("2d")!.getImageData(10, 10, 1, 1).data];
  })).toEqual([255, 0, 0, 255]);
  await editor.getByRole("button", { name: "Préparer le téléchargement" }).click();
  const pending = page.waitForEvent("download");
  await editor.getByRole("link", { name: "Télécharger l’image" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("photo-orientee.png");
  expect(await inspectImage(page, await readFile(await download.path()))).toEqual({
    width: 80, height: 120, topLeft: [255, 0, 0, 255], bottomRight: [0, 0, 0, 0],
  });
  expect(writes).toEqual([]);
});

for (const mime of ["image/png", "image/jpeg"] as const) {
  test(`convertit un ${mime} en véritable WebP`, async ({ page }) => {
    await page.goto("/fr/outils/image-en-webp");
    const editor = page.getByRole("region", { name: "Choisissez une image JPG ou PNG" });
    await expect(editor).toHaveAttribute("data-ready", "true");
    const image = await fixture(page, mime);
    const writes: string[] = [];
    page.on("request", (request) => { if (request.method() !== "GET") writes.push(request.url()); });
    await editor.getByLabel("Choisir un fichier JPG ou PNG").setInputFiles(image);
    await expect(editor.getByRole("img", { name: "Image convertie" })).toBeVisible();
    const pending = page.waitForEvent("download");
    await editor.getByRole("link", { name: "Télécharger le WebP" }).click();
    const download = await pending;
    expect(download.suggestedFilename()).toBe("photo.webp");
    const bytes = await readFile(await download.path());
    expect(bytes.toString("ascii", 0, 4)).toBe("RIFF");
    expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
    const output = await inspectImage(page, bytes);
    expect(output).toMatchObject({ width: 120, height: 80 });
    expect(output.bottomRight[3]).toBe(mime === "image/png" ? 0 : 255);
    expect(writes).toEqual([]);
  });
}
