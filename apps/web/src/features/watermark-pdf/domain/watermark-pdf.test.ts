import { decodePDFRawStream, degrees, PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream } from "pdf-lib";
import { describe, expect, it } from "vitest";

import { applyWatermark, inspectWatermarkPdf } from "./watermark-pdf";
import { getWatermarkBox } from "./watermark-placement";

function png(): ArrayBuffer {
  return Uint8Array.from(Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==",
    "base64",
  )).buffer;
}

async function fixture(options?: { signed?: boolean; encrypted?: boolean; version?: string; rotation?: number }) {
  const document = await PDFDocument.create();
  document.setTitle("Document");
  document.addPage([200, 300]);
  const selected = document.addPage([400, 500]);
  selected.setCropBox(20, 30, 200, 300);
  selected.setRotation(degrees(options?.rotation ?? 90));
  if (options?.signed) document.context.register(document.context.obj({ Type: "Sig" }));
  if (options?.encrypted) document.context.trailerInfo.Encrypt = document.context.register(document.context.obj({}));
  if (options?.version) document.catalog.set(PDFName.of("Version"), PDFName.of(options.version));
  const bytes = new Uint8Array(await document.save());
  return new File([bytes], "document.pdf", { type: "application/pdf" });
}

const settings = { pages: [2], position: "top-left", opacity: .35 } as const;

describe("filigrane", () => {
  it("applique le filigrane une seule fois à la page choisie en tenant compte de son cadrage et de sa rotation", async () => {
    const file = await fixture();
    await expect(inspectWatermarkPdf(file)).resolves.toBe(2);
    const document = await PDFDocument.load(await applyWatermark(file, png(), { ...settings, pages: [2, 2] }));
    const [first, second] = document.getPages();
    expect(document.getTitle()).toBe("Document");
    expect(first.getSize()).toEqual({ width: 200, height: 300 });
    expect(first.node.Resources()?.get(PDFName.of("XObject"))).toBeUndefined();
    expect(second.getSize()).toEqual({ width: 400, height: 500 });
    expect(second.getRotation().angle).toBe(90);
    const contents = second.node.Contents();
    if (!(contents instanceof PDFArray)) throw new Error("Contenu PDF absent.");
    const instructions = contents.asArray()
      .map((ref) => document.context.lookup(ref))
      .filter((stream): stream is PDFRawStream => stream instanceof PDFRawStream)
      .map((stream) => new TextDecoder().decode(decodePDFRawStream(stream).decode())).join("\n");
    expect(instructions).toContain("1 0 0 1 104 48 cm");
    expect(instructions.match(/\/Image-\d+ Do/g)).toHaveLength(1);
    const states = second.node.Resources()?.lookup(PDFName.of("ExtGState"), PDFDict);
    expect(states?.asMap().size).toBe(1);
    const state = states?.lookup(states.keys()[0], PDFDict);
    expect(state?.lookup(PDFName.of("ca"), PDFNumber).asNumber()).toBe(.35);
  });

  it("borne et ancre l’image de la même façon dans l’aperçu et dans l’export", () => {
    const box = getWatermarkBox({ width: 400, height: 200 }, { width: 100, height: 100 }, "bottom-right");
    expect(box.width).toBeCloseTo(.18);
    expect(box.height).toBeCloseTo(.36);
    expect(box.x).toBeCloseTo(.76);
    expect(box.y).toBeCloseTo(.58);
  });

  it.each([{ pages: [] }, { pages: [3] }, { pages: [1.5] }, { opacity: .09 }, { opacity: Infinity }])(
    "refuse des réglages invalides %o",
    async (changes) => {
      await expect(applyWatermark(await fixture(), png(), { ...settings, ...changes })).rejects.toThrow();
    },
  );

  it("rejette les images invalides ou trop grandes", async () => {
    const file = await fixture();
    await expect(applyWatermark(file, new ArrayBuffer(16), settings)).rejects.toThrow(/image du filigrane/);
    const large = png();
    new DataView(large).setUint32(16, 20000);
    await expect(applyWatermark(file, large, settings)).rejects.toThrow(/image du filigrane/);
  });

  it("refuse un document signé, chiffré ou PDF 2.x", async () => {
    await expect(inspectWatermarkPdf(await fixture({ signed: true }))).rejects.toThrow(/signature numérique/);
    await expect(inspectWatermarkPdf(await fixture({ encrypted: true }))).rejects.toThrow(/chiffré/);
    await expect(inspectWatermarkPdf(await fixture({ version: "2.0" }))).rejects.toThrow(/version du PDF/);
  });
});
