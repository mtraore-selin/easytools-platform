import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("convertit un HEIC local en JPG et conserve les dimensions et les couleurs", async ({ page }) => {
  await page.goto("/fr/outils/jpg-en-png");
  await page.getByRole("button", { name: "Outils image" }).click();
  await page.locator("#tool-directory").getByRole("link", { name: "Convertir un HEIC en JPG" }).click();

  const workspace = page.getByRole("region", { name: "Choisissez une image HEIC" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  await expect(page.getByRole("link", { name: "EasyImage", exact: true })).toHaveAttribute("aria-current", "true");
  const unexpected: string[] = [];
  const origin = new URL(page.url()).origin;
  page.context().on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol === "blob:") return;
    if (request.method() === "GET" && !request.postData() && url.origin === origin
      && (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/heic/"))) return;
    unexpected.push(`${request.method()} ${url.pathname}`);
  });

  const fixture = await readFile(new URL("../fixtures/two-colors.heic", import.meta.url));
  await workspace.getByLabel("Choisir un fichier HEIC").setInputFiles({
    name: "Photo.HEIC", mimeType: "image/heic", buffer: fixture,
  });
  await expect(workspace.getByText("120 × 60 px")).toBeVisible({ timeout: 15_000 });
  const pending = page.waitForEvent("download");
  await workspace.getByRole("link", { name: "Télécharger le JPG" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("Photo.jpg");
  const jpeg = await readFile(await download.path());
  expect([...jpeg.subarray(0, 3)]).toEqual([255, 216, 255]);
  const [red, blue] = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(data)], { type: "image/jpeg" }));
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    return [[...context.getImageData(25, 30, 1, 1).data], [...context.getImageData(95, 30, 1, 1).data]];
  }, [...jpeg]);
  expect(red[0]).toBeGreaterThan(200);
  expect(red[2]).toBeLessThan(80);
  expect(blue[2]).toBeGreaterThan(200);
  expect(blue[0]).toBeLessThan(80);
  expect(unexpected).toEqual([]);
});

test("indique qu’un faux HEIC est illisible et permet de choisir un autre fichier", async ({ page }) => {
  await page.goto("/fr/outils/heic-en-jpg");
  const workspace = page.getByRole("region", { name: "Choisissez une image HEIC" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  await workspace.getByLabel("Choisir un fichier HEIC").setInputFiles({
    name: "photo.heic", mimeType: "image/heic", buffer: Buffer.from("Fichier illisible"),
  });
  await expect(workspace.getByRole("alert")).toContainText("Impossible de lire ce HEIC.");
  await expect(workspace.getByLabel("Changer d’image")).toBeEnabled();
  await expect(workspace.getByRole("link", { name: "Télécharger le JPG" })).toHaveCount(0);
});
