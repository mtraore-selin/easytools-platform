import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";

test("télécharge le Markdown modifié en Word avec son tableau, sans téléversement", async ({ page }) => {
  await page.goto("/fr/convertir");
  await page.getByRole("link", { name: "Convertir un Markdown en Word" }).click();
  const workspace = page.getByRole("region", { name: "Préparez votre document" });
  const action = workspace.getByRole("button", { name: "Télécharger le document Word" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  await expect(action).toBeDisabled();
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET" || new URL(request.url()).origin !== origin) unexpected.push(request.url());
  });
  const source = "# Révision\n\n| Volume | Valeur |\n| --- | --- |\n| Équivalence | 12 mL |";
  await workspace.getByLabel("Importer un fichier").setInputFiles({
    name: "dosage.markdown", mimeType: "text/markdown", buffer: Buffer.from(source),
  });
  await expect(workspace.getByRole("status")).toHaveText("dosage.markdown");
  await workspace.getByRole("textbox", { name: "Texte Markdown" }).fill(source.replace("12 mL", "14 mL"));
  const preview = page.frameLocator('iframe[title="Aperçu du Markdown"]');
  await expect(preview.getByRole("cell", { name: "14 mL" })).toBeVisible();
  const pending = page.waitForEvent("download");
  await action.click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("dosage.docx");
  const path = await download.path();
  const parts = unzipSync(new Uint8Array(await readFile(path)));
  expect(strFromU8(parts["word/document.xml"])).toMatch(/Heading1.*Révision.*<w:tbl>.*Équivalence.*14 mL/s);

  await page.goto("/fr/outils/word-en-pdf");
  const word = page.getByRole("region", { name: "Choisissez votre document Word" });
  await expect(word).toHaveAttribute("data-ready", "true");
  await word.getByLabel("Choisir un fichier DOCX").setInputFiles({
    name: "dosage.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: await readFile(path),
  });
  await expect(word.getByRole("status")).toHaveText("Aperçu prêt pour l’impression.");
  await expect(page.frameLocator('iframe[title="Aperçu du document Word"]').getByRole("cell", { name: "14 mL" })).toBeVisible();
  expect(unexpected).toEqual([]);
});
