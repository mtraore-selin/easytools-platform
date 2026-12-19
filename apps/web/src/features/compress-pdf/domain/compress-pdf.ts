import { compressPdfTool } from "@easytools/tool-manifest";
import { EncryptedPDFError, PDFDocument, PDFName } from "pdf-lib";

import { containsSignature } from "../../pdf-shared/contains-signature";

const { maxFileBytes, maxPages } = compressPdfTool.limits;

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
