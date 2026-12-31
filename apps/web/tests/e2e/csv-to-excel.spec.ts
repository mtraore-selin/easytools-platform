import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";

test("détecte le séparateur, permet de le corriger et exporte les cellules du CSV", async ({ page }) => {
  await page.goto("/fr/convertir");
  await page.getByRole("link", { name: "Convertir un CSV en Excel" }).click();
  const workspace = page.getByRole("region", { name: "Choisissez votre fichier CSV" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET" || new URL(request.url()).origin !== origin) unexpected.push(request.url());
  });
  await workspace.getByLabel("Choisir un fichier CSV ou TSV").setInputFiles({
    name: "matériel.csv", mimeType: "text/csv",
    buffer: Buffer.from('Référence;Article;Prix;Note\r\n00127;"Carnet; ligné";12,5;"Étape 1\r\nÉtape 2"\r\n00128;Stylo;2,75;=2+2\r\n'),
  });
  await expect(workspace.getByRole("status")).toHaveText("3 lignes · 4 colonnes");
  const separator = workspace.getByRole("combobox", { name: "Séparateur" });
  await expect(separator.getByRole("option", { name: /Automatique.*Point-virgule/ })).toHaveCount(1);
  await separator.selectOption("|");
  await expect(workspace.getByRole("columnheader", { name: "D", exact: true })).toHaveCount(0);
  await separator.selectOption(";");
  await expect(workspace.getByRole("cell", { name: "Carnet; ligné" })).toBeVisible();
  await expect(workspace.getByRole("cell", { name: "00127" })).toBeVisible();

  const pending = page.waitForEvent("download");
  await workspace.getByRole("button", { name: "Télécharger le classeur Excel" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("matériel.xlsx");
  const workbook = await readFile(await download.path());
  const parts = unzipSync(new Uint8Array(workbook));
  const sheet = strFromU8(parts["xl/worksheets/sheet1.xml"]);
  expect(sheet).toMatch(/r="A2" t="inlineStr".*00127.*r="C2" t="n"><v>12\.5<\/v>/s);
  expect(sheet).toContain("Étape 1\nÉtape 2");
  expect(sheet).toMatch(/r="D3" t="inlineStr".*=2\+2/s);
  expect(sheet).not.toContain("<f>");

  await page.goto("/fr/convertir");
  await page.getByRole("link", { name: "Convertir un Excel en PDF" }).click();
  const excel = page.getByRole("region", { name: "Choisissez votre classeur Excel" });
  await expect(excel).toHaveAttribute("data-ready", "true");
  await excel.getByLabel("Choisir un fichier XLSX").setInputFiles({
    name: "matériel.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: workbook,
  });
  const preview = page.frameLocator('iframe[title="Aperçu du classeur Excel"]');
  await expect(preview.getByRole("cell", { name: "00127" })).toBeVisible();
  await expect(preview.getByRole("cell", { name: "=2+2" })).toBeVisible();
  expect(unexpected).toEqual([]);
});
