import type { MergeProgress, PdfMergeEngine } from "../domain/PdfMergeEngine";

type WorkerResponse =
  | { readonly type: "progress"; readonly progress: MergeProgress }
  | { readonly type: "complete"; readonly buffer: ArrayBuffer }
  | { readonly type: "error"; readonly message: string };

export class WorkerPdfMergeEngine implements PdfMergeEngine {
  merge(
    files: readonly File[],
    options?: Parameters<PdfMergeEngine["merge"]>[1],
  ): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL("./pdf-merge.worker.ts", import.meta.url), {
        type: "module",
      });

      const cleanUp = () => {
        options?.signal?.removeEventListener("abort", abort);
        worker.terminate();
      };
      const abort = () => {
        cleanUp();
        reject(new DOMException("Fusion annulée", "AbortError"));
      };

      if (options?.signal?.aborted) {
        abort();
        return;
      }

      options?.signal?.addEventListener("abort", abort, { once: true });
      worker.addEventListener("message", (event: MessageEvent<WorkerResponse>) => {
        if (event.data.type === "progress") {
          options?.onProgress?.(event.data.progress);
          return;
        }
        if (event.data.type === "complete") {
          const result = new Blob([event.data.buffer], { type: "application/pdf" });
          cleanUp();
          resolve(result);
          return;
        }
        cleanUp();
        reject(new Error(event.data.message));
      });
      worker.addEventListener("error", () => {
        cleanUp();
        reject(new Error("Le moteur PDF local a rencontré une erreur."));
      });
      worker.postMessage({ type: "merge", files: [...files] });
    });
  }
}
