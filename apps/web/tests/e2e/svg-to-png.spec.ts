import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60">
  <rect x="0" y="0" width="60" height="60" fill="#ff0000"/>
  <image href="/svg-external-resource.png" x="80" y="10" width="20" height="20"/>
</svg>`;

test("convertit un SVG avec viewBox en PNG transparent sans charger ses ressources externes", async ({ page }) => {
  await page.goto("/fr/images");
  await page.getByRole("main").getByRole("link", { name: "Convertir un SVG en PNG" }).click();
  const workspace = page.getByRole("region", { name: "Choisissez une image SVG" });
  await expect(workspace).toHaveAttribute("data-ready", "true");

  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.context().on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol === "blob:") return;
    if (request.method() === "GET" && !request.postData() && url.origin === origin
      && url.pathname.startsWith("/_next/static/")) return;
    unexpected.push(`${request.method()} ${url.pathname}`);
  });

  await workspace.getByLabel("Choisir un fichier SVG").setInputFiles({
    name: "logo.SVG",
    mimeType: "image/svg+xml",
    buffer: Buffer.from(svg.replace("/svg-external-resource.png", `${origin}/svg-external-resource.png`)),
  });
  await expect(workspace.getByText("120 × 60 px")).toBeVisible();
  const pending = page.waitForEvent("download");
  await workspace.getByRole("link", { name: "Télécharger le PNG" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("logo.png");
  const png = await readFile(await download.path());
  expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);

  const [red, transparent] = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(data)], { type: "image/png" }));
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d")!;
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    return [[...context.getImageData(25, 30, 1, 1).data], [...context.getImageData(110, 50, 1, 1).data]];
  }, [...png]);
  expect(unexpected).toEqual([]);
  expect(red).toEqual([255, 0, 0, 255]);
  expect(transparent[3]).toBe(0);
});

test("refuse des dimensions trop grandes et permet de changer de SVG", async ({ page }) => {
  await page.goto("/fr/outils/svg-en-png");
  const workspace = page.getByRole("region", { name: "Choisissez une image SVG" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  await workspace.getByLabel("Choisir un fichier SVG").setInputFiles({
    name: "grand.svg", mimeType: "image/svg+xml", buffer: Buffer.from(svg.replace("120 60", "5000 4000")),
  });
  await expect(workspace.getByRole("alert")).toContainText("16 millions de pixels");
  await workspace.getByLabel("Changer d’image").setInputFiles({
    name: "logo.svg", mimeType: "image/svg+xml", buffer: Buffer.from(svg),
  });
  await expect(workspace.getByRole("link", { name: "Télécharger le PNG" })).toBeVisible();
});
