import { expect, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { getDocument, PasswordException } from "pdfjs-dist/legacy/build/pdf.mjs";

test("télécharge un PDF qui exige le mot de passe et reste lisible", async ({ page }) => {
  const source = await PDFDocument.create();
  source.setTitle("Document de test");
  source.addPage().drawText("Page à protéger");
  const password = "Révision locale 2026";
  await page.goto("/fr/outils/proteger-pdf");
  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() === "GET" && !request.postData()
      && url.origin === origin && url.pathname.startsWith("/_next/static/")) return;
    unexpected.push(`${request.method()} ${url.pathname}`);
  });
  await workspace.getByLabel("Choisir un fichier PDF").setInputFiles({
    name: "notes.pdf", mimeType: "application/pdf", buffer: Buffer.from(await source.save()),
  });
  const input = workspace.getByLabel("Mot de passe", { exact: true });
  const confirm = workspace.getByLabel("Confirmer le mot de passe");
  const protect = workspace.getByRole("button", { name: "Protéger et télécharger le PDF" });
  await input.fill(password);
  await confirm.fill("Mauvaise confirmation");
  await protect.click();
  await expect(workspace.getByRole("alert")).toHaveText("Les deux mots de passe doivent être identiques.");
  await confirm.fill(password);
  const pending = page.waitForEvent("download");
  await protect.click();
  await expect(workspace.getByRole("status")).toHaveText("Copie protégée téléchargée.");
  const download = await pending;
  expect(download.suggestedFilename()).toBe("notes-protege.pdf");
  await expect(input).toHaveValue("");
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(Buffer.from(chunk));
  const bytes = Buffer.concat(chunks);
  const locked = getDocument({ data: Uint8Array.from(bytes) });
  try {
    await expect(locked.promise).rejects.toBeInstanceOf(PasswordException);
  } finally {
    await locked.destroy();
  }
  const opened = getDocument({ data: Uint8Array.from(bytes), password, useSystemFonts: true });
  try {
    const document = await opened.promise;
    expect(document.numPages).toBe(1);
    expect((await document.getMetadata()).info).toMatchObject({ Title: "Document de test" });
    const content = await (await document.getPage(1)).getTextContent();
    expect(content.items.map((item) => "str" in item ? item.str : "").join("")).toBe("Page à protéger");
  } finally {
    await opened.destroy();
  }
  expect(unexpected).toEqual([]);
});
