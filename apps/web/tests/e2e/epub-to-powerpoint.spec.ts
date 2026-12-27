import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { sampleEpub } from "../fixtures/epub";

test("prévisualise les diapositives puis télécharge les chapitres et l’illustration dans un PPTX local", async ({ page }, testInfo) => {
  await page.goto("/fr/convertir");
  await page.getByRole("searchbox").fill("epub pptx");
  await page.getByRole("link", { name: /Convertir un EPUB en PowerPoint/ }).click();
  const workspace = page.getByRole("region", { name: "Choisissez votre EPUB" });
  await expect(workspace).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  const image = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(40, 30);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "teal";
    context.fillRect(0, 0, 40, 30);
    return [...new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer())];
  });

  const unexpected: string[] = [];
  const origin = new URL(page.url()).origin;
  page.on("request", (request) => {
    if (request.method() !== "GET" || new URL(request.url()).origin !== origin) unexpected.push(request.url());
  });
  const picker = workspace.getByLabel("Choisir un fichier EPUB");
  await picker.setInputFiles({
    name: "balade.epub", mimeType: "application/epub+zip",
    buffer: Buffer.from(sampleEpub({ extraFiles: { "Livre/illustrations/local.png": Uint8Array.from(image) } })),
  });
  await expect(workspace.getByRole("status")).toHaveText("Présentation prête à télécharger.");
  const preview = page.getByRole("region", { name: "Aperçu de la présentation" });
  await expect(preview.getByRole("heading", { name: "Une balade à Lyon" })).toBeVisible();
  await preview.getByRole("button", { name: "Diapositive suivante" }).press("Enter");
  await expect(preview.getByText("Nous traversons la Saône.")).toBeVisible();
  await preview.getByRole("combobox").selectOption("2");
  await expect(preview.getByRole("img", { name: "Illustration locale" })).toBeVisible();
  await preview.getByRole("button", { name: "Diapositive suivante" }).click();
  await expect(preview.getByRole("heading", { name: "Le retour" })).toBeVisible();
  await expect(preview.getByRole("button", { name: "Diapositive suivante" })).toBeDisabled();

  const pending = page.waitForEvent("download");
  await workspace.getByRole("button", { name: "Télécharger la présentation PowerPoint" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("balade.pptx");
  const path = testInfo.outputPath("balade.pptx");
  await download.saveAs(path);
  const parts = unzipSync(new Uint8Array(await readFile(path)));
  expect(strFromU8(parts["ppt/slides/slide1.xml"])).toContain("<a:t>Une balade à Lyon</a:t>");
  expect(strFromU8(parts["ppt/slides/slide2.xml"])).toContain("<a:t>Nous traversons la Saône.</a:t>");
  expect(strFromU8(parts["ppt/slides/slide3.xml"])).toContain('descr="Illustration locale"');
  expect(strFromU8(parts["ppt/slides/slide4.xml"])).toContain("<a:t>La place est éclairée.</a:t>");
  const media = Object.keys(parts).find((key) => key.startsWith("ppt/media/") && key.endsWith(".png"));
  expect(media && [...parts[media]]).toEqual(image);
  expect(unexpected).toEqual([]);
});
