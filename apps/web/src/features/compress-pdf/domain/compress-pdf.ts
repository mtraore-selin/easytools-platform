import { compressPdfTool } from "@easytools/tool-manifest";
import { EncryptedPDFError, PDFArray, PDFDict, PDFDocument, PDFName, type PDFObject } from "pdf-lib";

const { maxFileBytes, maxPages } = compressPdfTool.limits;
const typeKey = PDFName.of("Type");
const signatureType = PDFName.of("Sig");
const timestampType = PDFName.of("DocTimeStamp");
const byteRangeKey = PDFName.of("ByteRange");
const contentsKey = PDFName.of("Contents");

function containsSignature(document: PDFDocument): boolean {
  const pending: PDFObject[] = document.context.enumerateIndirectObjects()
    .map(([, object]) => object);

  // Indirect objects are already in the list. Walk their direct children too.
  while (pending.length > 0) {
    const object = pending.pop();
    if (object instanceof PDFDict) {
      const type = object.lookup(typeKey);
      if (type === signatureType || type === timestampType
        || (object.has(byteRangeKey) && object.has(contentsKey))) return true;
      for (const value of object.values()) pending.push(value);
    } else if (object instanceof PDFArray) {
      for (let index = 0; index < object.size(); index++) pending.push(object.get(index));
    }
  }
  return false;
}

export async function compressPdf(
  file: File,
  optimizeImages?: (document: PDFDocument) => Promise<void>,
): Promise<ArrayBuffer | null> {
  if (file.size > maxFileBytes) {
    throw new Error(`Le PDF dépasse la limite de ${maxFileBytes / (1024 * 1024)} Mo.`);
  }

  let bytes: ArrayBuffer;
  try {
    bytes = await file.arrayBuffer();
  } catch {
    throw new Error("Impossible de lire le fichier sélectionné.");
  }
  const header = new TextDecoder().decode(bytes.slice(0, 8));
  if (!header.startsWith("%PDF-")) throw new Error("Le fichier sélectionné n’est pas au format PDF.");
  // The installed writer always emits PDF 1.7.
  if (/^%PDF-[2-9]/.test(header)) {
    throw new Error("Cette version du PDF n’est pas compatible avec la compression.");
  }

  let document: PDFDocument;
  let pageCount: number;
  try {
    document = await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: true });
    pageCount = document.getPageCount();
  } catch (error) {
    // pdf-lib 1.x builds can lose the subclass prototype when extending Error.
    if (error instanceof EncryptedPDFError || (error instanceof Error
      && error.message.startsWith("Input document to `PDFDocument.load` is encrypted."))) {
      throw new Error("Le PDF est chiffré. La compression ne prend pas en charge les PDF chiffrés.");
    }
    throw new Error("Impossible de lire le PDF et de compter ses pages. Le fichier est peut-être endommagé ou incompatible.");
  }

  if (pageCount === 0) throw new Error("Le PDF ne contient aucune page.");
  if (pageCount > maxPages) {
    throw new Error(`Ce PDF contient ${pageCount} pages. La compression accepte jusqu’à ${maxPages} pages.`);
  }
  const version = document.catalog.lookup(PDFName.of("Version"));
  if (version instanceof PDFName && /^[2-9]/.test(version.decodeText())) {
    throw new Error("Cette version du PDF n’est pas compatible avec la compression.");
  }
  if (containsSignature(document)) {
    throw new Error("Ce PDF contient une signature numérique. Conservez le fichier original.");
  }

  await optimizeImages?.(document);
  try {
    const output = await document.save({
      useObjectStreams: true,
      addDefaultPage: false,
      updateFieldAppearances: false,
    });
    if (output.byteLength >= file.size) return null;
    if (output.buffer instanceof ArrayBuffer
      && output.byteOffset === 0 && output.byteLength === output.buffer.byteLength) {
      return output.buffer;
    }
    return new Uint8Array(output).buffer;
  } catch {
    throw new Error("Impossible de réécrire ce PDF. Conservez le fichier original.");
  }
}
