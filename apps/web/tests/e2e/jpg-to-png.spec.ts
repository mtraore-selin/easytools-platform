import { expect, test } from "@playwright/test";

test("convertit un JPEG orienté en PNG localement", async ({ page }) => {
  await page.goto("/fr/outils/jpg-en-png");
  await expect(page.getByRole("link", { name: "EasyImage", exact: true })).toHaveAttribute("aria-current", "true");
  const workspace = page.getByRole("region", { name: "Choisissez une image JPG" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  const jpegUrl = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 80;
    canvas.height = 40;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "red";
    context.fillRect(0, 0, 40, 40);
    context.fillStyle = "blue";
    context.fillRect(40, 0, 40, 40);
    return canvas.toDataURL("image/jpeg");
  });
  const jpeg = Buffer.from(jpegUrl.split(",")[1], "base64");
  // EXIF orientation 6 means the JPEG is displayed rotated by 90 degrees.
  const orientation = Buffer.from("ffe1002245786966000049492a0008000000010012010300010000000600000000000000", "hex");
  const source = Buffer.concat([jpeg.subarray(0, 2), orientation, jpeg.subarray(2)]);

  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() === "GET" && !request.postData() && url.origin === origin
      && (url.pathname.startsWith("/_next/static/") || url.protocol === "blob:")) return;
    unexpected.push(`${request.method()} ${url.pathname}`);
  });
  await workspace.getByLabel("Choisir un fichier JPG").setInputFiles({
    name: "photo.jpeg", mimeType: "image/jpeg", buffer: source,
  });
  await expect(workspace.getByRole("img", { name: "Image convertie" })).toBeVisible();
  await expect(workspace.getByText("40 × 80 px")).toBeVisible();
  const pending = page.waitForEvent("download");
  await workspace.getByRole("link", { name: "Télécharger le PNG" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("photo.png");
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(Buffer.from(chunk));
  const png = Buffer.concat(chunks);
  expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([40, 80]);
  expect(unexpected).toEqual([]);
});
