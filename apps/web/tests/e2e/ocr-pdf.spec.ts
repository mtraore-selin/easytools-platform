import { expect, test } from "@playwright/test";
import { decodePDFRawStream, degrees, PDFDict, PDFDocument, PDFName, PDFRawStream } from "pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

test("rend un scan tourné recherchable et conserve le texte déjà présent", async ({ page }) => {
  await page.goto("/fr/outils/ocr-pdf");
  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await expect(workspace).toHaveAttribute("data-ready", "true");
  const scanImage = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 600;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "black";
    context.font = "56px Arial";
    context.fillText("DOCUMENT DE TEST", 130, 205);
    context.fillText("Bonjour tout le monde", 130, 310);
    return canvas.toDataURL("image/png");
  });
  const source = await PDFDocument.create();
  const scan = source.addPage([340, 500]);
  scan.setCropBox(20, 25, 300, 450);
  scan.setRotation(degrees(90));
  scan.drawImage(await source.embedPng(scanImage), { x: 320, y: 25, width: 450, height: 300, rotate: degrees(90) });
  source.addPage().drawText("Texte déjà présent");
  await workspace.getByLabel("Choisir un fichier PDF").setInputFiles({
    name: "scan.pdf", mimeType: "application/pdf", buffer: Buffer.from(await source.save()),
  });
  await expect(workspace.getByRole("combobox", { name: "Langue du document" })).toHaveValue("fra");
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  const models: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() === "GET" && !request.postData() && url.origin === origin) {
      if (url.pathname.endsWith(".traineddata.gz")) models.push(url.pathname);
      if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/ocr/v7/")) return;
    }
    unexpected.push(`${request.method()} ${url.pathname}`);
  });
  const pending = page.waitForEvent("download");
  await workspace.getByRole("button", { name: "Reconnaître le texte et télécharger" }).click();
  await expect(workspace.getByRole("status")).toHaveText("PDF téléchargé · 1 page traitée par OCR.", { timeout: 20_000 });
  const download = await pending;
  expect(download.suggestedFilename()).toBe("scan-ocr.pdf");
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(Buffer.from(chunk));
  const bytes = Buffer.concat(chunks);
  const output = await PDFDocument.load(bytes);
  const first = output.getPage(0);
  expect(first.getRotation().angle).toBe(90);
  expect(first.getCropBox()).toEqual({ x: 20, y: 25, width: 300, height: 450 });
  const xobjects = first.node.Resources()?.lookup(PDFName.of("XObject"), PDFDict);
  const content = xobjects?.keys().map((key) => xobjects.lookup(key))
    .filter((entry) => entry instanceof PDFRawStream) ?? [];
  expect(content.map((entry) => entry.dict.lookup(PDFName.of("Subtype"))?.toString())).toEqual(["/Image", "/Form"]);
  const layer = new TextDecoder().decode(decodePDFRawStream(content[1]).decode());
  expect(layer).toContain("3 Tr");

  const readable = getDocument({ data: Uint8Array.from(bytes), useSystemFonts: true });
  try {
    const pdf = await readable.promise;
    const recognized = await (await pdf.getPage(1)).getTextContent();
    const text = recognized.items.map((item) => "str" in item ? item.str + (item.hasEOL ? " " : "") : "").join("");
    expect(text.replace(/\s+/g, " ")).toMatch(/DOCUMENT DE TEST.*Bonjour tout le monde/);
    const unchanged = await (await pdf.getPage(2)).getTextContent();
    expect(unchanged.items.map((item) => "str" in item ? item.str : "").join("")).toBe("Texte déjà présent");
  } finally {
    await readable.destroy();
  }
  expect(models).toEqual(["/ocr/v7/fra.traineddata.gz"]);
  expect(unexpected).toEqual([]);
});
