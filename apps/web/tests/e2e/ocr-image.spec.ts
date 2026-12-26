import { expect, test } from "@playwright/test";

test("reconnaît le texte d’une image, permet de le copier et l’exporte en TXT localement", async ({ page, context }) => {
  await page.goto("/fr/images");
  await page.getByRole("searchbox", { name: "Rechercher un outil" }).fill("ocr photo");
  await page.getByRole("link", { name: /Reconnaître le texte d’une image/ }).click();
  const workspace = page.getByRole("region", { name: "Choisissez une image à lire" });
  await expect(workspace).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);

  const image = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 280;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "black";
    ctx.font = "54px Arial";
    ctx.fillText("Bonjour tout le monde", 48, 108);
    ctx.fillText("École et bibliothèque", 48, 204);
    return canvas.toDataURL("image/png");
  });
  const origin = new URL(page.url()).origin;
  const models: string[] = [];
  const unexpected: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() === "GET" && !request.postData() && url.origin === origin) {
      if (url.pathname.endsWith(".traineddata.gz")) models.push(url.pathname);
      if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/ocr/v7/")) return;
    }
    unexpected.push(`${request.method()} ${url.pathname}`);
  });
  await workspace.getByLabel("Choisir une image").setInputFiles({
    name: "notes.png", mimeType: "image/png", buffer: Buffer.from(image.split(",")[1], "base64"),
  });
  await expect(workspace.getByRole("img", { name: "Aperçu de l’image à lire" })).toBeVisible();
  const language = workspace.getByRole("combobox", { name: "Langue du texte" });
  await expect(language).toHaveValue("fra");
  await workspace.getByRole("button", { name: "Reconnaître le texte" }).click();

  const preview = workspace.getByRole("textbox", { name: "Texte reconnu" });
  await expect(preview).toHaveValue(/Bonjour tout le monde\s+École et bibliothèque/, { timeout: 20_000 });
  const recognized = await preview.inputValue();
  const result = workspace.getByRole("region", { name: "Texte reconnu" });
  await result.getByRole("button", { name: "Copier le texte" }).click();
  await expect(result.getByRole("status")).toHaveText("Texte copié.");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(recognized);

  const pending = page.waitForEvent("download");
  await result.getByRole("button", { name: "Télécharger le .txt" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("notes-texte.txt");
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString("utf8")).toBe(recognized);
  await language.selectOption("eng");
  await expect(preview).toHaveCount(0);
  expect(models).toEqual(["/ocr/v7/fra.traineddata.gz"]);
  expect(unexpected).toEqual([]);
});
