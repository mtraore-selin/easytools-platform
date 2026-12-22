import { expect, test } from "@playwright/test";

test("compare les images au pointeur et au clavier sans les envoyer au réseau", async ({ page, isMobile }) => {
  await page.goto("/fr/images");
  await page.getByRole("link", { name: "Comparer deux images" }).click();
  const editor = page.getByRole("region", { name: "Choisissez deux images" });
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
  await editor.getByLabel("Image originale", { exact: true }).setInputFiles({
    name: "originale.png", mimeType: "image/png", buffer: Buffer.from(png[0]),
  });
  const original = editor.getByRole("img", { name: "Aperçu de l’image originale" });
  await expect(original).toBeVisible();
  await editor.getByLabel("Image retouchée", { exact: true }).setInputFiles({
    name: "retouchee.png", mimeType: "image/png", buffer: Buffer.from(png[1]),
  });
  const slider = editor.getByRole("slider", { name: "Séparateur de comparaison" });
  await expect(slider).toHaveValue("50");
  await expect(original).toHaveCSS("object-fit", "contain");
  const modified = editor.getByRole("img", { name: "Aperçu de l’image retouchée" });
  await expect(modified).toHaveAttribute("height", "140");
  const stage = editor.locator(".image-comparison-stage");
  const bounds = (await stage.boundingBox())!;
  const position = { x: bounds.width * .75, y: bounds.height * .5 };
  if (isMobile) await stage.tap({ position });
  else await stage.click({ position });
  await expect(slider).toHaveValue("75");
  await expect(original.locator("..")).toHaveCSS("clip-path", "inset(0px 25% 0px 0px)");
  await slider.press("Home");
  await expect(slider).toHaveAttribute("aria-valuetext", "0 % originale, 100 % retouchée");
  await slider.press("End");
  await expect(slider).toHaveValue("100");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(uploads).toEqual([]);
});
