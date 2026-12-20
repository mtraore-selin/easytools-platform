import { expect, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

test("copie et télécharge le texte Unicode du PDF dans l’ordre des pages", async ({ context, page }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/fr/outils/extraire-texte-pdf");
  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() === "GET" && url.origin === origin && url.pathname.startsWith("/_next/static/")) return;
    unexpected.push(`${request.method()} ${url.pathname}`);
  });
  const pdf = await PDFDocument.create();
  const first = pdf.addPage();
  first.drawText("Révision de chimie", { x: 30, y: 680 });
  first.drawText("Deuxième ligne", { x: 30, y: 650 });
  pdf.addPage();
  pdf.addPage().drawText("Éléments à retenir", { x: 30, y: 680 });
  await workspace.getByLabel("Choisir un fichier PDF").setInputFiles({
    name: "revision.pdf", mimeType: "application/pdf", buffer: Buffer.from(await pdf.save()),
  });
  const expected = "Révision de chimie\nDeuxième ligne\n\nÉléments à retenir";
  await expect(workspace.getByRole("textbox", { name: "Texte extrait" })).toHaveValue(expected);
  await expect(workspace.getByText("2 sur 3 pages contiennent du texte.", { exact: false })).toBeVisible();
  await workspace.getByRole("button", { name: "Copier le texte" }).click();
  await expect(workspace.getByText("Texte copié.")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(expected);
  const pending = page.waitForEvent("download");
  await workspace.getByRole("button", { name: "Télécharger le .txt" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("revision.txt");
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString("utf8")).toBe(expected);
  expect(unexpected).toEqual([]);
});
