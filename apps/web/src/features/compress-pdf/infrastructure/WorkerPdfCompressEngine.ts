export type CompressWorkerResponse =
  | { readonly type: "complete"; readonly buffer: ArrayBuffer | null }
  | { readonly type: "error"; readonly message: string };

export function compressPdfInWorker(
  file: File,
  signal: AbortSignal,
  mode: CompressionMode = "standard",
): Promise<ArrayBuffer | null> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL("./pdf-compress.worker.ts", import.meta.url), {
      type: "module",
    });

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
      reject(new Error("Le moteur PDF local a rencontré une erreur."));
    }

    signal.addEventListener("abort", abort, { once: true });
    worker.addEventListener("message", (event: MessageEvent<CompressWorkerResponse>) => {
      cleanUp();
      if (event.data.type === "error") reject(new Error(event.data.message));
      else resolve(event.data.buffer);
    });
    worker.addEventListener("error", fail);
    worker.addEventListener("messageerror", fail);
    try {
      worker.postMessage({ file, mode } satisfies CompressWorkerRequest);
    } catch {
      fail();
    }
  });
}
export type CompressionMode = "standard" | "strong";

export interface CompressWorkerRequest {
  readonly file: File;
  readonly mode: CompressionMode;
}

