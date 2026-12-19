import type { PDFDocumentLoadingTask } from "pdfjs-dist/types/src/display/api";

const MAX_PREVIEW_EDGE = 1200;

export interface PdfPreviewPage {
  readonly width: number;
  readonly height: number;
  convertToPdfPoint(x: number, y: number): number[];
}

export interface PdfPreview {
  render(pageNumber: number, canvas: HTMLCanvasElement, signal: AbortSignal): Promise<PdfPreviewPage>;
  close(): void;
}

function abortError(): DOMException {
  return new DOMException("Aperçu annulé.", "AbortError");
}

async function untilAborted<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  let onAbort: (() => void) | undefined;
  try {
    const aborted = new Promise<never>((_, reject) => {
      onAbort = () => reject(signal.reason ?? abortError());
      if (signal.aborted) onAbort();
      else signal.addEventListener("abort", onAbort, { once: true });
    });
    return await Promise.race([work, aborted]);
  } finally {
    if (onAbort) signal.removeEventListener("abort", onAbort);
  }
}

export async function openPdfPreview(file: File, signal: AbortSignal): Promise<PdfPreview> {
  const [pdfjs, bytes] = await untilAborted(Promise.all([import("pdfjs-dist"), file.arrayBuffer()]), signal);
  signal.throwIfAborted();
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
    const pdf = await untilAborted(task.promise, lifetime.signal);

    return {
      async render(pageNumber, canvas, renderSignal) {
        lifetime.signal.throwIfAborted();
        renderSignal.throwIfAborted();
        active?.abort(abortError());
        const current = new AbortController();
        const combined = AbortSignal.any([renderSignal, current.signal, lifetime.signal]);
        active = current;
        const pending = previous.then(async () => {
          combined.throwIfAborted();
          const page = await untilAborted(pdf.getPage(pageNumber), combined);
          const source = page.getViewport({ scale: 1 });
          const largestEdge = Math.max(source.width, source.height);
          if (!Number.isFinite(largestEdge) || largestEdge <= 0 || source.width <= 0 || source.height <= 0) {
            throw new Error("Les dimensions de cette page ne permettent pas de l’afficher.");
          }
          const viewport = page.getViewport({ scale: Math.min(1, MAX_PREVIEW_EDGE / largestEdge) });
          const width = Math.max(1, Math.round(viewport.width));
          const height = Math.max(1, Math.round(viewport.height));
          const scaleX = width / viewport.width;
          const scaleY = height / viewport.height;
          canvas.width = width;
          canvas.height = height;
          const render = page.render({ canvas, viewport, transform: [scaleX, 0, 0, scaleY, 0, 0] });
          const cancel = () => render.cancel();
          combined.addEventListener("abort", cancel, { once: true });
          try {
            await render.promise;
            combined.throwIfAborted();
            return { width, height, convertToPdfPoint: (x: number, y: number) => viewport.convertToPdfPoint(x / scaleX, y / scaleY) };
          } catch (error) {
            combined.throwIfAborted();
            throw error;
          } finally {
            combined.removeEventListener("abort", cancel);
          }
        });
        previous = pending.catch(() => undefined);
        return pending;
      },
      close,
    };
  } catch (error) {
    close(error);
    throw error;
  }
}
