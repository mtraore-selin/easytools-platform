import { expect, test } from "@playwright/test";

test("retire les métadonnées d’un JPEG et conserve son orientation sans téléversement", async ({ page }) => {
  await page.goto("/fr/images");
  await page.getByRole("searchbox", { name: "Rechercher un outil" }).fill("exif gps");
  await page.getByRole("link", { name: /Supprimer les métadonnées d’une image/ }).click();
  const workspace = page.getByRole("region", { name: "Choisissez une image à nettoyer" });
  await expect(workspace).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  const jpegUrl = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 80;
    canvas.height = 40;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "red";
    context.fillRect(0, 0, 40, 40);
    return canvas.toDataURL("image/jpeg");
  });
  const jpeg = Buffer.from(jpegUrl.split(",")[1], "base64");
  // EXIF orientation 6 displays the stored 80 × 40 pixels as 40 × 80.
  const orientation = Buffer.from("ffe1002245786966000049492a0008000000010012010300010000000600000000000000", "hex");
  const comment = Buffer.from("easyimage-test-original-comment");
  const commentHeader = Buffer.alloc(4);
  commentHeader.writeUInt16BE(0xfffe);
  commentHeader.writeUInt16BE(comment.length + 2, 2);
  const source = Buffer.concat([jpeg.subarray(0, 2), orientation, commentHeader, comment, jpeg.subarray(2)]);

  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET" || request.postData() || new URL(request.url()).origin !== origin) {
      unexpected.push(`${request.method()} ${request.url()}`);
    }
  });
  await workspace.getByLabel("Choisir une image").setInputFiles({
    name: "photo.jpeg", mimeType: "image/jpeg", buffer: source,
  });
  await expect(workspace.getByRole("img", { name: "Image nettoyée" })).toBeVisible();
  await expect(workspace.getByText("40 × 80 px")).toBeVisible();
  const pending = page.waitForEvent("download");
  await workspace.getByRole("link", { name: "Télécharger le PNG nettoyé" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("photo-sans-metadonnees.png");
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(Buffer.from(chunk));
  const png = Buffer.concat(chunks);
  expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([40, 80]);
  expect(png.includes(comment)).toBe(false);
  for (let offset = 8; offset < png.length; offset += 12 + png.readUInt32BE(offset)) {
    expect(png.toString("ascii", offset + 4, offset + 8)).not.toBe("eXIf");
  }
  expect(unexpected).toEqual([]);
});
