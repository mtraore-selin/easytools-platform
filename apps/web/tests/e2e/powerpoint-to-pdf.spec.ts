import { expect, test } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { samplePowerPoint } from "../fixtures/powerpoint";

test("imprime les diapositives visibles aux proportions du PPTX, dans l’ordre et sans téléversement", async ({ page, context }) => {
  await page.goto("/fr/convertir");
  await page.getByRole("link", { name: "Convertir un PowerPoint en PDF" }).click();
  const workspace = page.getByRole("region", { name: "Choisissez votre présentation PowerPoint" });
  await expect(workspace).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  const image = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(48, 32);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#EF7B36";
    context.fillRect(0, 0, canvas.width, canvas.height);
    return [...new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer())];
  });

  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET" || new URL(request.url()).origin !== origin) unexpected.push(request.url());
  });
  await workspace.getByLabel("Choisir un fichier PPTX").setInputFiles({
    name: "révision.pptx",
    mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    buffer: Buffer.from(await samplePowerPoint(`image/png;base64,${Buffer.from(image).toString("base64")}`)),
  });
  await expect(workspace.getByRole("status")).toHaveText("2 diapositives à imprimer.");
  const preview = page.frameLocator('iframe[title="Aperçu de la présentation PowerPoint"]');
  await expect(preview.getByText("Présentation de révision")).toBeVisible();
  await expect(preview.getByText("Consulter la référence")).not.toHaveAttribute("href", "https://example.invalid/reference");
  await workspace.getByRole("button", { name: "Diapositive suivante" }).press("Enter");
  await expect(preview.getByText("Dernière diapositive")).toBeVisible();
  await expect(preview.locator("img")).toBeVisible();
  await expect(preview.getByText("Diapositive masquée")).toHaveCount(0);

  const printable = await context.newPage();
  await printable.setContent(await preview.locator("html").evaluate((html) => "<!doctype html>" + html.outerHTML));
  const task = getDocument({ data: Uint8Array.from(await printable.pdf({ preferCSSPageSize: true })), useSystemFonts: true });
  try {
    const output = await task.promise;
    expect(output.numPages).toBe(2);
    const first = await output.getPage(1);
    expect(first.getViewport({ scale: 1 }).width).toBeCloseTo(960, 0);
    expect(first.getViewport({ scale: 1 }).height).toBeCloseTo(540, 0);
    const textOf = async (number: number) => (await (await output.getPage(number)).getTextContent()).items
      .map((item) => "str" in item ? item.str : "").join(" ");
    expect(await textOf(1)).toMatch(/Présentation de révision.*Consulter la référence/);
    expect(await textOf(2)).toContain("Dernière diapositive");
  } finally {
    await task.destroy();
    await printable.close();
  }

  await preview.locator("body").evaluate((body) => {
    body.ownerDocument.defaultView!.print = () => body.setAttribute("data-test-print", "true");
  });
  await workspace.getByRole("button", { name: "Enregistrer en PDF" }).click();
  await expect(preview.locator("body")).toHaveAttribute("data-test-print", "true");
  expect(unexpected).toEqual([]);
});
