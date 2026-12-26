import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { sampleEpub } from "../fixtures/epub";

test("exporte les chapitres et une illustration locale dans un DOCX modifiable", async ({ page }, testInfo) => {
  await page.goto("/fr/convertir");
  await page.getByRole("link", { name: "Convertir un EPUB en Word" }).click();
  const workspace = page.getByRole("region", { name: "Choisissez votre EPUB" });
  await expect(workspace).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  const png = await page.evaluate(async () => {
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
  await workspace.getByLabel("Choisir un fichier EPUB").setInputFiles({
    name: "balade.epub", mimeType: "application/epub+zip",
    buffer: Buffer.from(sampleEpub({ extraFiles: { "Livre/illustrations/local.png": Uint8Array.from(png) } })),
  });
  await expect(workspace.getByRole("status")).toHaveText("Document Word prêt à télécharger.");
  await expect(page.getByRole("img", { name: "Illustration locale" })).toBeVisible();
  const pending = page.waitForEvent("download");
  await workspace.getByRole("button", { name: "Télécharger le document Word" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("balade.docx");
  const path = testInfo.outputPath("balade.docx");
  await download.saveAs(path);
  const parts = unzipSync(new Uint8Array(await readFile(path)));
  const xml = strFromU8(parts["word/document.xml"]);
  expect(xml).toMatch(/Une balade à Lyon.*Heading1.*Le départ.*<w:i\/>.*la Saône.*r:embed="rId1".*w:type="page".*Le retour/s);
  expect([...parts["word/media/illustration-1.png"]]).toEqual(png);
  expect(strFromU8(parts["word/_rels/document.xml.rels"])).toContain('Target="media/illustration-1.png"');
  expect(unexpected).toEqual([]);
});
