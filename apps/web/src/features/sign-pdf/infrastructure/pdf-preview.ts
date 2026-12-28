import { removePdfTool } from "@easytools/tool-manifest";
import type { PDFDocumentLoadingTask } from "pdfjs-dist/types/src/display/api";

import { assertUnencryptedPdf, waitForPdf } from "../../pdf-shared/local-extraction-pdf";
import { positionPdfText, type PositionedPdfText } from "../../pdf-shared/positioned-pdf-text";

const MAX_PREVIEW_EDGE = 1200;

export interface PdfPreviewPage {
  readonly width: number;
  readonly height: number;
  convertToPdfPoint(x: number, y: number): number[];
}

interface RenderedPdfPage extends PdfPreviewPage {
  readonly pageWidth: number;
  readonly pageHeight: number;
}

export interface PdfPreview {
  readonly pageCount: number;
  render(pageNumber: number, canvas: HTMLCanvasElement, signal: AbortSignal, maxEdge?: number): Promise<PdfPreviewPage>;
  close(): void;
}

export interface OcrPdfPreview extends PdfPreview {
  hasText(pageNumber: number, signal: AbortSignal): Promise<boolean>;
}

export interface ExportPdfPreview extends PdfPreview {
  render(pageNumber: number, canvas: HTMLCanvasElement, signal: AbortSignal, maxEdge?: number): Promise<RenderedPdfPage>;
}

interface TextExportPdfPreview extends ExportPdfPreview {
  render(pageNumber: number, canvas: HTMLCanvasElement, signal: AbortSignal, maxEdge?: number):
    Promise<RenderedPdfPage & { text: readonly PositionedPdfText[] }>;
}

function abortError(): DOMException {
  return new DOMException("Aperçu annulé.", "AbortError");
}

export function openPdfPreview(file: File, signal: AbortSignal, purpose: "ocr"): Promise<OcrPdfPreview>;
export function openPdfPreview(file: File, signal: AbortSignal, purpose: "word"): Promise<ExportPdfPreview>;
export function openPdfPreview(file: File, signal: AbortSignal, purpose: "epub"): Promise<TextExportPdfPreview>;
export function openPdfPreview(file: File, signal: AbortSignal, purpose?: "compare" | "redact" | "export"): Promise<PdfPreview>;
export async function openPdfPreview(file: File, signal: AbortSignal, purpose?: "compare" | "redact" | "ocr" | "export" | "word" | "epub"):
  Promise<OcrPdfPreview & TextExportPdfPreview> {
  if (purpose && file.size > removePdfTool.limits.maxFileBytes) throw new Error("Le PDF dépasse la limite de 25 Mo.");
  const [pdfjs, bytes] = await waitForPdf(Promise.all([import("pdfjs-dist"), file.arrayBuffer()]), signal);
  signal.throwIfAborted();
  if (purpose && new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") {
    throw new Error("Ce fichier n’est pas un PDF valide.");
  }
  const port = new Worker(new URL("./pdf-preview.worker.ts", import.meta.url), { type: "module" });
  const lifetime = new AbortController();
  const decoder = pdfjs.PDFWorker.create({ port });
  let task: PDFDocumentLoadingTask | undefined;
  let active: AbortController | undefined;
  let previous: Promise<unknown> = Promise.resolve();

  function close(reason: unknown = abortError()) {
    if (lifetime.signal.aborted) return;
    lifetime.abort(reason);
    active?.abort(reason);
    signal.removeEventListener("abort", onAbort);
    // Let PDF.js release its own rendering resources before terminating our port.
    // A worker startup error may prevent the destroy handshake from completing.
    const stop = () => {
      decoder.destroy();
      port.terminate();
    };
    const timeout = setTimeout(stop, 1000);
    void task?.destroy().catch(() => undefined).finally(() => {
      clearTimeout(timeout);
      stop();
    });
  }

  const onAbort = () => close(signal.reason);
  signal.addEventListener("abort", onAbort, { once: true });
  port.addEventListener("error", () => close(new Error("Le moteur d’aperçu PDF n’a pas pu démarrer.")), { once: true });
  port.addEventListener("messageerror", () => close(new Error("Le moteur d’aperçu PDF a rencontré une erreur.")), { once: true });

  try {
    task = pdfjs.getDocument({
      data: new Uint8Array(bytes),
      worker: decoder,
      disableWorkerRendering: true,
      useWorkerFetch: false,
      useWasm: false,
      enableXfa: false,
      stopAtErrors: true,
      useSystemFonts: true,
      maxImageSize: 24_000_000,
      canvasMaxAreaInBytes: 32 * 1024 * 1024,
    });
    const pdf = await waitForPdf(task.promise, lifetime.signal);
    if (purpose) {
      await assertUnencryptedPdf(pdf, lifetime.signal);
      if (pdf.numPages > removePdfTool.limits.maxPages) throw new Error("Le PDF dépasse la limite de 200 pages.");
    }

    return {
      pageCount: pdf.numPages,
      async hasText(pageNumber, textSignal) {
        const signal = AbortSignal.any([textSignal, lifetime.signal]);
        signal.throwIfAborted();
        const page = await waitForPdf(pdf.getPage(pageNumber), signal);
        const reader = page.streamTextContent().getReader();
        let foundText = false;
        try {
          while (true) {
            const { done, value } = await waitForPdf(reader.read(), signal);
            if (done) return foundText;
            foundText ||= value.items.some((item: { str?: string }) => item.str?.trim());
          }
        } finally {
          reader.releaseLock();
          page.cleanup();
        }
      },
      async render(pageNumber, canvas, renderSignal, maxEdge = MAX_PREVIEW_EDGE) {
        lifetime.signal.throwIfAborted();
        renderSignal.throwIfAborted();
        active?.abort(abortError());
        const current = new AbortController();
        const combined = AbortSignal.any([renderSignal, current.signal, lifetime.signal]);
        active = current;
        const pending = previous.then(async () => {
          combined.throwIfAborted();
          const page = await waitForPdf(pdf.getPage(pageNumber), combined);
          const source = page.getViewport({ scale: 1 });
          const largestEdge = Math.max(source.width, source.height);
          if (!Number.isFinite(largestEdge) || largestEdge <= 0 || source.width <= 0 || source.height <= 0) {
            throw new Error("Les dimensions de cette page ne permettent pas de l’afficher.");
          }
          const scaleLimit = purpose === "ocr" || purpose === "word" ? 3 : purpose === "redact" || purpose === "export" || purpose === "epub" ? 2 : 1;
          const viewport = page.getViewport({ scale: Math.min(scaleLimit, maxEdge / largestEdge) });
          const width = Math.max(1, Math.round(viewport.width));
          const height = Math.max(1, Math.round(viewport.height));
          const scaleX = width / viewport.width;
          const scaleY = height / viewport.height;
          canvas.width = width;
          canvas.height = height;
          const render = page.render({
            canvas, viewport, transform: [scaleX, 0, 0, scaleY, 0, 0],
            annotationMode: purpose === "redact" || purpose === "ocr" ? pdfjs.AnnotationMode.DISABLE : undefined,
          });
          const cancel = () => render.cancel();
          combined.addEventListener("abort", cancel, { once: true });
          try {
            await render.promise;
            combined.throwIfAborted();
            const text = purpose === "epub"
              ? positionPdfText(await waitForPdf(page.getTextContent(), combined), viewport, canvas, pdfjs) : [];
            return {
              width, height, text, pageWidth: source.width, pageHeight: source.height,
              convertToPdfPoint: (x: number, y: number) => viewport.convertToPdfPoint(x / scaleX, y / scaleY),
            };
          } catch (error) {
            combined.throwIfAborted();
            throw error;
          } finally {
            combined.removeEventListener("abort", cancel);
            if (purpose) page.cleanup();
          }
        });
        previous = pending.catch(() => undefined);
        return pending;
      },
      close,
    };
  } catch (error) {
    close(error);
    if (purpose && error instanceof pdfjs.PasswordException) throw new Error("Choisissez un PDF non chiffré.");
    throw error;
  }
}
