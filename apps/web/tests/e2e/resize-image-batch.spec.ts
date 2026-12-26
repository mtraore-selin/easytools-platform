import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { unzipSync } from "fflate";

test("réduit les images portrait et paysage dans un ZIP et conserve l’original déjà assez petit", async ({ page }) => {
  await page.goto("/fr/outils/redimensionner-image");
  await page.getByRole("link", { name: "Redimensionner plusieurs images" }).click();
  const workspace = page.getByRole("region", { name: "Choisissez les images à redimensionner" });
  await expect(workspace).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  const fixtures = await page.evaluate(async () => Promise.all([[160, 100], [100, 160], [32, 24]].map(async ([width, height]) => {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "teal";
    context.fillRect(0, 0, width / 2, height);
    const png = await canvas.convertToBlob({ type: "image/png" });
    return [...new Uint8Array(await png.arrayBuffer())];
  })));
  const uploads: string[] = [];
  page.on("request", (request) => { if (request.method() !== "GET") uploads.push(request.url()); });
  await workspace.getByLabel("Choisir des images").setInputFiles([
    ...fixtures.map((bytes, index) => ({ name: `image-${index}.png`, mimeType: "image/png", buffer: Buffer.from(bytes) })),
    { name: "illisible.png", mimeType: "image/png", buffer: Buffer.from("invalide") },
  ]);
  const maxSize = workspace.getByRole("textbox", { name: "Taille maximale du côté le plus long (px)" });
  const resize = workspace.getByRole("button", { name: "Redimensionner les images" });
  await maxSize.fill("0");
  await expect(resize).toBeDisabled();
  await maxSize.fill("80");
  await resize.click();
  await expect(workspace.getByRole("status")).toHaveText("ZIP prêt · 3 sur 4 incluses.");
  await expect(workspace.getByText(/80 × 50 px/)).toBeVisible();
  await expect(workspace.getByText(/50 × 80 px/)).toBeVisible();
  await expect(workspace.getByText(/Original conservé/)).toBeVisible();
  await expect(workspace.getByText(/Exclue du ZIP/)).toBeVisible();

  const pending = page.waitForEvent("download");
  const exportLink = workspace.getByRole("link", { name: "Télécharger le ZIP" });
  await exportLink.click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("images-redimensionnees.zip");
  const archive = unzipSync(new Uint8Array(await readFile(await download.path())));
  expect(Object.keys(archive)).toEqual(["01-image-0-80x50.png", "02-image-1-50x80.png", "03-image-2.png"]);
  const landscape = Buffer.from(archive["01-image-0-80x50.png"]);
  const portrait = Buffer.from(archive["02-image-1-50x80.png"]);
  expect([landscape.readUInt32BE(16), landscape.readUInt32BE(20)]).toEqual([80, 50]);
  expect([portrait.readUInt32BE(16), portrait.readUInt32BE(20)]).toEqual([50, 80]);
  expect([...archive["03-image-2.png"]]).toEqual(fixtures[2]);
  await maxSize.fill("60");
  await expect(exportLink).toHaveCount(0);
  expect(uploads).toEqual([]);
});
