import { removePdfTool } from "@easytools/tool-manifest";
import { EncryptedPDFError, PDFDocument } from "pdf-lib";

import type { PageSelectionMode } from "./page-selection";

const { maxFileBytes, maxPages } = removePdfTool.limits;

export type PdfPageOperation = PageSelectionMode | "reorder";

async function openPdf(file: File, mode: PdfPageOperation): Promise<PDFDocument> {
  if (file.size > maxFileBytes) {
    throw new Error(`Le PDF dépasse la limite de ${maxFileBytes / (1024 * 1024)} Mo.`);
  }
  let document: PDFDocument;
  let pageCount: number;
  try {
    const bytes = await file.arrayBuffer();
    if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") {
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
  if (mode !== "extract" && pageCount < 2) throw new Error("Le PDF doit contenir au moins deux pages.");
  if (pageCount > maxPages) {
    throw new Error(`Ce PDF contient ${pageCount} pages. La limite est de ${maxPages} pages.`);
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
