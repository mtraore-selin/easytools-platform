export type ImagesToPdfResponse =
  | { readonly type: "progress"; readonly completed: number }
  | { readonly type: "complete"; readonly buffer: ArrayBuffer }
  | { readonly type: "error"; readonly message: string };

export function imagesToPdfInWorker(files: readonly File[], signal: AbortSignal, onProgress: (completed: number) => void): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL("./images-to-pdf.worker.ts", import.meta.url), { type: "module" });

    function cleanUp() {
      signal.removeEventListener("abort", abort);
      worker.terminate();
    }

    function abort() {
      cleanUp();
      reject(signal.reason);
    }

    function fail() {
      cleanUp();
      reject(new Error("Le moteur de création du PDF n’a pas pu démarrer."));
    }

    signal.addEventListener("abort", abort, { once: true });
    worker.addEventListener("message", ({ data }: MessageEvent<ImagesToPdfResponse>) => {
      if (data.type === "progress") {
        onProgress(data.completed);
        return;
      }
      cleanUp();
      if (data.type === "complete") resolve(data.buffer);
      else reject(new Error(data.message));
    });
    worker.addEventListener("error", fail, { once: true });
    worker.addEventListener("messageerror", fail, { once: true });
    try {
      worker.postMessage(files);
    } catch {
      fail();
    }
  });
}
