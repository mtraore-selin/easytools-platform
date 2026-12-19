import { decodePDFRawStream, degrees, PDFArray, PDFDocument, PDFRawStream } from "pdf-lib";
import { describe, expect, it } from "vitest";

import { applyPageNumbers, type PageNumberOptions } from "./number-pdf";
import { pageMaskPresets } from "./page-mask-presets";

const settings = { pages: [3, 1, 3], start: 9, position: "bottom-center" } as const;
const headerMask = { bounds: pageMaskPresets[1].bounds, pages: [1, 2, 2] };

async function fixture() {
  const document = await PDFDocument.create();
  document.addPage([400, 500]).drawText("Source");
  const rotated = document.addPage([450, 450]);
  rotated.setCropBox(20, 40, 350, 360);
  rotated.setRotation(degrees(90));
  document.addPage([400, 500]);
  return new File([new Uint8Array(await document.save())], "fusion.pdf", { type: "application/pdf" });
}

function commands(document: PDFDocument, index: number): string {
  const contents = document.getPage(index).node.Contents();
  if (!(contents instanceof PDFArray)) throw new Error("Contenu PDF introuvable.");
  return contents.asArray()
    .map((ref) => document.context.lookup(ref))
    .filter((stream) => stream instanceof PDFRawStream)
    .map((stream) => new TextDecoder().decode(decodePDFRawStream(stream).decode()))
    .join("\n");
}

describe("applyPageNumbers", () => {
  it("applique les masques avant les nouveaux numéros et respecte les pages tournées", async () => {
    const result = await PDFDocument.load(await applyPageNumbers(await fixture(), {
      ...settings, masks: [headerMask],
    }));
    expect(result.getPageCount()).toBe(3);
    expect(commands(result, 0)).toMatch(/<536F75726365> Tj[\s\S]*1 1 1 rg[\s\S]*<39> Tj/);
    const rotated = commands(result, 1);
    expect(rotated.match(/1 1 1 rg/g)).toHaveLength(1);
    expect(rotated).toContain("1 0 0 1 42.75 40 cm");
    expect(rotated).not.toContain(" Tj");
    expect(commands(result, 2)).toContain("<3130> Tj");
    expect(commands(result, 2)).not.toContain("1 1 1 rg");
  });

  it.each<{ options: Partial<PageNumberOptions>; error: RegExp }>([
    { options: { start: 1.5 }, error: /réglages de numérotation/ },
    { options: { pages: [4] }, error: /page valide/ },
    { options: { masks: [{ ...headerMask, pages: [0] }] }, error: /zones à masquer/ },
    {
      options: { masks: [{ ...headerMask, bounds: { ...headerMask.bounds, right: 1001 } }] },
      error: /zones à masquer/,
    },
  ])("refuse des réglages invalides ($options)", async ({ options, error }) => {
    await expect(applyPageNumbers(await fixture(), { ...settings, ...options })).rejects.toThrow(error);
  });
});
