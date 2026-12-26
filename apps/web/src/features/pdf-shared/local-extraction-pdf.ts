import { removePdfTool } from "@easytools/tool-manifest";
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist/types/src/display/api";

export type PdfJs = typeof import("pdfjs-dist");

const { maxFileBytes, maxPages } = removePdfTool.limits;

export function waitForPdf<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    if (signal.aborted) abort();
    else signal.addEventListener("abort", abort, { once: true });
    void work.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}

export async function assertUnencryptedPdf(pdf: PDFDocumentProxy, signal: AbortSignal): Promise<void> {
  const [{ info }, permissions] = await waitForPdf(Promise.all([pdf.getMetadata(), pdf.getPermissions()]), signal);
  if (("EncryptFilterName" in info && info.EncryptFilterName) || permissions !== null) {
    throw new Error("Choisissez un PDF non chiffré.");
  }
}

export async function withLocalExtractionPdf<T>(
  file: File,
  signal: AbortSignal,
  extract: (pdf: PDFDocumentProxy, pdfjs: PdfJs, operation: AbortSignal) => Promise<T>,
  options?: { readonly maxImageSize?: number; readonly fontExtraProperties?: boolean },
): Promise<T> {
  signal.throwIfAborted();
  if (file.size > maxFileBytes) throw new Error("Le PDF dépasse la limite de 25 Mo.");
  const [pdfjs, bytes] = await waitForPdf(Promise.all([import("pdfjs-dist"), file.arrayBuffer()]), signal);
  if (!new TextDecoder().decode(bytes.slice(0, 5)).startsWith("%PDF-")) throw new Error("Ce fichier n’est pas un PDF valide.");

  const port = new Worker(new URL("../sign-pdf/infrastructure/pdf-preview.worker.ts", import.meta.url), { type: "module" });
  const engine = pdfjs.PDFWorker.create({ port });
  const workerFailure = new AbortController();
  port.addEventListener("error", () => workerFailure.abort(new Error("Le moteur PDF local n’a pas pu démarrer.")), { once: true });
  port.addEventListener("messageerror", () => workerFailure.abort(new Error("Le moteur PDF local a rencontré une erreur.")), { once: true });
  const operation = AbortSignal.any([signal, workerFailure.signal]);
  let task: PDFDocumentLoadingTask | undefined;
  try {
    task = pdfjs.getDocument({
      data: new Uint8Array(bytes), worker: engine, disableWorkerRendering: true,
      useWorkerFetch: false, useWasm: false, enableXfa: false, stopAtErrors: true,
      ...options, isOffscreenCanvasSupported: false,
    });
    const pdf = await waitForPdf(task.promise, operation);
    await assertUnencryptedPdf(pdf, operation);
    if (pdf.numPages > maxPages) throw new Error(`Ce PDF contient ${pdf.numPages} pages. La limite est de ${maxPages} pages.`);
    return await extract(pdf, pdfjs, operation);
  } catch (error) {
    if (error instanceof pdfjs.PasswordException) throw new Error("Choisissez un PDF non chiffré.");
    if (error instanceof pdfjs.InvalidPDFException) throw new Error("Impossible de lire ce PDF.");
    throw error;
  } finally {
    const stop = () => { engine.destroy(); port.terminate(); };
    const timeout = setTimeout(stop, 1000);
    void (task?.destroy() ?? Promise.resolve()).catch(() => undefined).finally(() => {
      clearTimeout(timeout);
      stop();
    });
  }
}
