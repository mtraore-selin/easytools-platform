import { removePdfTool } from "@easytools/tool-manifest";
import { degrees, EncryptedPDFError, PDFDocument, PDFName } from "pdf-lib";

import { containsSignature } from "../../pdf-shared/contains-signature";
import type { PageSelectionMode } from "./page-selection";

const { maxFileBytes, maxPages } = removePdfTool.limits;

export type PdfPageOperation = PageSelectionMode | "reorder" | "rotate";

async function openPdf(file: File, mode: PdfPageOperation): Promise<PDFDocument> {
  if (file.size > maxFileBytes) {
    throw new Error(`Le PDF dépasse la limite de ${maxFileBytes / (1024 * 1024)} Mo.`);
  }
  let document: PDFDocument;
  let pageCount: number;
  let header: string;
  try {
    const bytes = await file.arrayBuffer();
    header = new TextDecoder().decode(bytes.slice(0, 8));
    if (!header.startsWith("%PDF-")) {
      throw new Error("En-tête PDF invalide.");
    }
    document = await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: true });
    pageCount = document.getPageCount();
  } catch (error) {
    if (error instanceof EncryptedPDFError || (error instanceof Error
      && error.message.startsWith("Input document to `PDFDocument.load` is encrypted."))) {
      throw new Error("Le PDF est chiffré. Choisissez un PDF non chiffré.");
    }
    throw new Error("Impossible de lire le PDF et de compter ses pages.");
  }
  if (pageCount === 0) throw new Error("Le PDF doit contenir au moins une page.");
  if ((mode === "remove" || mode === "reorder") && pageCount < 2) {
    throw new Error("Le PDF doit contenir au moins deux pages.");
  }
  if (pageCount > maxPages) {
    throw new Error(`Ce PDF contient ${pageCount} pages. La limite est de ${maxPages} pages.`);
  }
  if (mode === "rotate") {
    // pdf-lib serializes the whole document with a PDF 1.7 header.
    const version = document.catalog.lookup(PDFName.of("Version"));
    if (/^%PDF-[2-9]/.test(header) || (version instanceof PDFName && /^[2-9]/.test(version.decodeText()))) {
      throw new Error("Cette version du PDF n’est pas compatible avec la rotation.");
    }
    if (containsSignature(document)) {
      throw new Error("Ce PDF contient une signature numérique. Conservez le fichier original.");
    }
  }
  return document;
}

export async function inspectPdf(file: File, mode: PdfPageOperation = "remove"): Promise<number> {
  return (await openPdf(file, mode)).getPageCount();
}

async function copyPages(
  source: PDFDocument,
  indices: number[],
  failureMessage: string,
): Promise<ArrayBuffer> {
  try {
    const document = await PDFDocument.create();
    for (const page of await document.copyPages(source, indices)) document.addPage(page);
    const bytes = await document.save({ addDefaultPage: false, updateFieldAppearances: false });
    return new Uint8Array(bytes).buffer;
  } catch {
    throw new Error(failureMessage);
  }
}

async function copySelectedPages(
  file: File,
  pages: readonly number[],
  mode: PageSelectionMode,
): Promise<ArrayBuffer> {
  const source = await openPdf(file, mode);
  const pageCount = source.getPageCount();
  if (pages.length === 0 || pages.some((page) => !Number.isInteger(page) || page < 1 || page > pageCount)) {
    throw new Error(`Choisissez des pages entre 1 et ${pageCount}.`);
  }
  const selected = new Set(pages);
  const extracting = mode === "extract";
  if (!extracting && selected.size === pageCount) throw new Error("Conservez au moins une page.");

  const kept = source.getPageIndices().filter((index) => selected.has(index + 1) === extracting);
  return copyPages(source, kept, extracting
    ? "Impossible de créer le PDF avec les pages extraites."
    : "Impossible de créer le PDF avec les pages restantes.");
}

export function removePdfPages(file: File, pages: readonly number[]): Promise<ArrayBuffer> {
  return copySelectedPages(file, pages, "remove");
}

export function extractPdfPages(file: File, pages: readonly number[]): Promise<ArrayBuffer> {
  return copySelectedPages(file, pages, "extract");
}

export async function reorderPdfPages(file: File, pages: readonly number[]): Promise<ArrayBuffer> {
  const source = await openPdf(file, "reorder");
  const pageCount = source.getPageCount();
  const ordered = Array.from(new Set(pages));
  if (pages.length !== pageCount || ordered.length !== pageCount
    || ordered.some((page) => !Number.isInteger(page) || page < 1 || page > pageCount)) {
    throw new Error(`Indiquez chaque page une seule fois, de 1 à ${pageCount}.`);
  }
  return copyPages(source, ordered.map((page) => page - 1), "Impossible de créer le PDF réorganisé.");
}

export async function rotatePdfPages(file: File, rotations: readonly number[]): Promise<ArrayBuffer> {
  const source = await openPdf(file, "rotate");
  const pages = source.getPages();
  const allowed = [0, 90, 180, 270];
  if (rotations.length !== pages.length || pages.some((_, index) => !allowed.includes(rotations[index]))) {
    throw new Error("Indiquez une rotation valide pour chaque page.");
  }
  try {
    pages.forEach((page, index) => {
      const delta = rotations[index];
      if (delta === 0) return;
      const sum = page.getRotation().angle + delta;
      page.setRotation(degrees(((sum % 360) + 360) % 360));
    });
    const bytes = await source.save({ addDefaultPage: false, updateFieldAppearances: false });
    return new Uint8Array(bytes).buffer;
  } catch {
    throw new Error("Impossible de créer le PDF avec les pages pivotées.");
  }
}
