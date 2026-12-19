import { expect, test } from "@playwright/test";
import {
  decodePDFRawStream, degrees, PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream,
} from "pdf-lib";

test("ajoute un filigrane local aux pages choisies, y compris une page tournée", async ({ page }) => {
  const document = await PDFDocument.create();
  for (const width of [400, 420, 440, 460]) document.addPage([width, 700]).drawText(`Page ${width}`);
  document.getPage(2).setRotation(degrees(90));
  const source = Buffer.from(await document.save());

  await page.goto("/fr/outils/ajouter-filigrane-pdf");
  await expect(page.locator("[data-ready='true']")).toBeVisible();
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.context().on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() === "GET" && request.postData() === null) {
      if (url.origin === origin && url.pathname.startsWith("/_next/static/")) return;
      if (request.resourceType() === "image" && (
        (url.protocol === "blob:" && url.origin === origin) || request.url().startsWith("data:image/png;")
      )) return;
    }
    unexpected.push(`${request.method()} ${url.protocol}${url.host}${url.protocol === "data:" ? "" : url.pathname}`);
  });

  const workspace = page.getByRole("region", { name: "Choisissez votre PDF" });
  await workspace.getByLabel("Choisir un fichier PDF").setInputFiles({
    name: "rapport.pdf", mimeType: "application/pdf", buffer: source,
  });
  await workspace.getByLabel("Texte du filigrane").fill("DOCUMENT DE TEST");
  await workspace.getByRole("radio", { name: "Pages sélectionnées" }).check();
  const selection = workspace.getByRole("textbox", { name: "Pages à marquer" });
  const prepare = workspace.getByRole("button", { name: "Préparer le PDF" });
  await selection.fill("5");
  await expect(prepare).toBeDisabled();
  await selection.fill("1, 3-4");
  await workspace.getByRole("combobox", { name: "Position", exact: true }).selectOption("top-left");

  const angle = workspace.getByRole("slider", { name: "Inclinaison" });
  const originalAngle = await angle.inputValue();
  await angle.press("ArrowRight");
  await expect(angle).not.toHaveValue(originalAngle);

  const opacity = workspace.getByRole("slider", { name: "Opacité" });
  const originalOpacity = await opacity.inputValue();
  await opacity.press("ArrowRight");
  await expect(opacity).not.toHaveValue(originalOpacity);

  const previewPage = workspace.getByRole("combobox", { name: "Page de l’aperçu" });
  const preview = workspace.locator("[data-preview-ready='true']");
  const overlay = preview.locator("[data-watermark-overlay]");
  await previewPage.selectOption("2");
  await expect(preview).toBeVisible();
  await expect(overlay).toBeHidden();
  await previewPage.selectOption("3");
  await expect(overlay).toBeVisible();
  const expected = await preview.evaluate((element) => {
    const viewport = element.getBoundingClientRect();
    const mark = element.querySelector("[data-watermark-overlay]")!.getBoundingClientRect();
    // At 90°, visual x is PDF y and visual y is PDF x for the fixture.
    return {
      x: (mark.bottom - viewport.top) / viewport.height * 440,
      y: (mark.left - viewport.left) / viewport.width * 700,
      opacity: Number(getComputedStyle(element.querySelector("[data-watermark-overlay]")!).opacity),
    };
  });

  await prepare.click();
  const pending = page.waitForEvent("download");
  await workspace.getByRole("link", { name: "Télécharger le PDF avec filigrane" }).click();
  const download = await pending;
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(Buffer.from(chunk));
  const output = await PDFDocument.load(Buffer.concat(chunks));
  expect(output.getPages().map((entry) => [entry.getWidth(), entry.getHeight(), entry.getRotation().angle]))
    .toEqual([[400, 700, 0], [420, 700, 0], [440, 700, 90], [460, 700, 0]]);
  expect(output.getPages().map((entry) =>
    entry.node.Resources()?.lookupMaybe(PDFName.of("XObject"), PDFDict)?.keys().length ?? 0,
  )).toEqual([1, 0, 1, 1]);

  const rotated = output.getPage(2);
  const graphicsState = rotated.node.Resources()?.lookupMaybe(PDFName.of("ExtGState"), PDFDict);
  const opacities = graphicsState?.values().map((entry) =>
    output.context.lookup(entry, PDFDict).lookup(PDFName.of("ca"), PDFNumber).asNumber(),
  );
  expect(opacities).toEqual([expected.opacity]);
  const streams = rotated.node.Contents();
  expect(streams).toBeInstanceOf(PDFArray);
  const commands = (streams as PDFArray).asArray().map((ref) => output.context.lookup(ref))
    .filter((stream) => stream instanceof PDFRawStream)
    .map((stream) => new TextDecoder().decode(decodePDFRawStream(stream).decode())).join("\n");
  const placement = commands.match(/1 0 0 1 ([\d.]+) ([\d.]+) cm\s+[^\n]+ cm[\s\S]*?\/Image[^\s]+ Do/);
  expect(placement).not.toBeNull();
  expect(Math.abs(Number(placement![1]) - expected.x)).toBeLessThan(1.5);
  expect(Math.abs(Number(placement![2]) - expected.y)).toBeLessThan(1.5);
  expect(unexpected).toEqual([]);
});
