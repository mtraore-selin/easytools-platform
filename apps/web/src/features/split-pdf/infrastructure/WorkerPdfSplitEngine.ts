import type {
  PdfSplitEngine,
  SplitPdfResult,
  SplitProgress,
} from "../domain/PdfSplitEngine";
import type { SplitFileValidation } from "../domain/split-pdf";

type WorkerRequest =
  | { readonly type: "inspect"; readonly file: File }
  | { readonly type: "split"; readonly file: File; readonly splitAfterPage: number };
type WorkerResponse =
  | { readonly type: "progress"; readonly progress: SplitProgress }
  | { readonly type: "inspected"; readonly validation: SplitFileValidation }
  | {
    readonly type: "complete";
    readonly firstBuffer: ArrayBuffer;
    readonly secondBuffer: ArrayBuffer;
  }
  | { readonly type: "error"; readonly message: string };

export class WorkerPdfSplitEngine implements PdfSplitEngine {
  async inspect(file: File, signal?: AbortSignal): Promise<SplitFileValidation> {
    const response = await this.request({ type: "inspect", file }, { signal });
    if (response.type !== "inspected") throw new Error("Vérification du PDF impossible.");
    return response.validation;
  }

  async split(
    file: File,
    splitAfterPage: number,
    options?: Parameters<PdfSplitEngine["split"]>[2],
  ): Promise<SplitPdfResult> {
    const response = await this.request({ type: "split", file, splitAfterPage }, options);
    if (response.type !== "complete") throw new Error("Division du PDF impossible.");
    return [
      new Blob([response.firstBuffer], { type: "application/pdf" }),
      new Blob([response.secondBuffer], { type: "application/pdf" }),
    ];
  }

  private request(
    request: WorkerRequest,
    options?: Parameters<PdfSplitEngine["split"]>[2],
  ): Promise<Extract<WorkerResponse, { type: "inspected" | "complete" }>> {
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL("./pdf-split.worker.ts", import.meta.url), {
        type: "module",
      });

      const cleanUp = () => {
        options?.signal?.removeEventListener("abort", abort);
        worker.terminate();
      };
      const abort = () => {
        cleanUp();
        reject(new DOMException("Division annulée", "AbortError"));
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
        cleanUp();
        if (event.data.type === "error") reject(new Error(event.data.message));
        else resolve(event.data);
      });
      worker.addEventListener("error", () => {
        cleanUp();
        reject(new Error("Le moteur PDF local a rencontré une erreur."));
      });
      try {
        worker.postMessage(request);
      } catch (error) {
        cleanUp();
        reject(error);
      }
    });
  }
}
