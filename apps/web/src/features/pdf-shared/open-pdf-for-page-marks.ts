import { removePdfTool } from "@easytools/tool-manifest";
import { EncryptedPDFError, PDFDocument, PDFName } from "pdf-lib";

import { containsSignature } from "./contains-signature";

const { maxFileBytes, maxPages } = removePdfTool.limits;

export async function openPdfForPageMarks(
  file: File,
  operation = "l’ajout d’un filigrane",
  { supportsPdf2 = false }: { readonly supportsPdf2?: boolean } = {},
): Promise<PDFDocument> {
  if (file.size > maxFileBytes) {
    throw new Error(`Le PDF dépasse la limite de ${maxFileBytes / (1024 * 1024)} Mo.`);
  }
  let document: PDFDocument;
  let header: string;
  let count: number;
  try {
    const bytes = await file.arrayBuffer();
    header = new TextDecoder().decode(bytes.slice(0, 8));
    if (!header.startsWith("%PDF-")) throw new Error("En-tête PDF invalide.");
    document = await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: true });
    count = document.getPageCount();
  } catch (error) {
    if (error instanceof EncryptedPDFError || (error instanceof Error
      && error.message.startsWith("Input document to `PDFDocument.load` is encrypted."))) {
      throw new Error("Le PDF est chiffré. Choisissez un PDF non chiffré.");
    }
    throw new Error("Impossible de lire le PDF et de compter ses pages.");
  }
  if (count < 1) throw new Error("Le PDF doit contenir au moins une page.");
  if (count > maxPages) throw new Error(`Ce PDF contient ${count} pages. La limite est de ${maxPages} pages.`);
  const version = document.catalog.lookup(PDFName.of("Version"));
  if (!supportsPdf2 && (/^%PDF-[2-9]/.test(header) || (version instanceof PDFName && /^[2-9]/.test(version.decodeText())))) {
    throw new Error(`Cette version du PDF n’est pas compatible avec ${operation}.`);
  }
  if (containsSignature(document)) {
    throw new Error("Ce PDF contient une signature numérique. Conservez le fichier original.");
  }
  return document;
}
