import { decodePDFRawStream, degrees, PDFArray, PDFDocument, PDFName, PDFRawStream } from "pdf-lib";
import { describe, expect, it } from "vitest";

import { inspectSignPdf, signPdf } from "./sign-pdf";

function png(): ArrayBuffer {
  return Uint8Array.from(Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==",
    "base64",
  )).buffer;
}

const placement = { pageNumber: 2, x: 110, y: 120, width: 70, height: 20, angle: -90 };

async function fixture(options?: { signed?: boolean; version?: string; encrypted?: boolean }) {
  const document = await PDFDocument.create();
  document.setTitle("Document d’essai");
  document.addPage([200, 300]);
  const target = document.addPage([400, 500]);
  target.setCropBox(20, 30, 200, 300);
  target.setRotation(degrees(270));
  if (options?.signed) {
    document.context.register(document.context.obj({ Type: "Sig" }));
  }
  if (options?.version) document.catalog.set(PDFName.of("Version"), PDFName.of(options.version));
  if (options?.encrypted) document.context.trailerInfo.Encrypt = document.context.register(document.context.obj({}));
  const buffer = new Uint8Array(await document.save());
  return new File([buffer], "document.pdf", { type: "application/pdf" });
}

describe("signature visuelle", () => {
  it("applique l’image sur la page choisie en conservant l’ordre et la rotation de la page", async () => {
    const file = await fixture();
    await expect(inspectSignPdf(file)).resolves.toBe(2);
    const exported = await PDFDocument.load(await signPdf(file, png(), placement));
    const [first, second] = exported.getPages();
    expect(exported.getTitle()).toBe("Document d’essai");
    expect(first.getSize()).toEqual({ width: 200, height: 300 });
    expect(first.node.Resources()?.get(PDFName.of("XObject"))).toBeUndefined();
    expect(second.getSize()).toEqual({ width: 400, height: 500 });
    expect(second.getRotation().angle).toBe(270);
    const contents = second.node.Contents();
    if (!(contents instanceof PDFArray)) throw new Error("Contenu PDF absent.");
    const instructions = contents.asArray()
      .map((ref) => exported.context.lookup(ref))
      .filter((stream): stream is PDFRawStream => stream instanceof PDFRawStream)
      .map((stream) => new TextDecoder().decode(decodePDFRawStream(stream).decode())).join("\n");
    expect(instructions).toContain("1 0 0 1 110 120 cm");
    expect(instructions).toContain("70 0 0 20 0 0 cm");
    expect(instructions).toMatch(/\n\/Image-\d+ Do\n/);
  });

  it.each([
    { pageNumber: 0 }, { pageNumber: 3 }, { x: 225 }, { y: 80 },
    { x: NaN }, { width: 0 }, { height: Infinity }, { angle: 45 },
  ])("rejette un emplacement invalide %o", async (changes) => {
    await expect(signPdf(await fixture(), png(), { ...placement, ...changes })).rejects.toThrow();
  });

  it("rejette les signatures PNG illisibles ou démesurées", async () => {
    const file = await fixture();
    await expect(signPdf(file, new ArrayBuffer(16), placement)).rejects.toThrow(/image de la signature/);
    const large = png();
    new DataView(large).setUint32(16, 20000);
    await expect(signPdf(file, large, placement)).rejects.toThrow(/image de la signature/);
  });

  it("refuse les PDF protégés et les documents PDF 2.x", async () => {
    await expect(inspectSignPdf(await fixture({ signed: true }))).rejects.toThrow(/signature numérique/);
    await expect(inspectSignPdf(await fixture({ encrypted: true }))).rejects.toThrow(/chiffré/);
    await expect(inspectSignPdf(await fixture({ version: "2.0" }))).rejects.toThrow(/version du PDF/);
  });
});
