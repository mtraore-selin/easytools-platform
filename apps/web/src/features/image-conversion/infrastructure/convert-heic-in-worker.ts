interface Conversion {
  readonly blob: Blob;
  readonly width: number;
  readonly height: number;
}

interface Limits {
  readonly maxEdge: number;
  readonly maxPixels: number;
  readonly sizeError: string;
}

type WorkerResponse = Conversion | { readonly error: string };

export function convertHeicInWorker(file: File, limits: Limits, signal: AbortSignal): Promise<Conversion> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker("/heic/convert.worker.js");
    const timeout = setTimeout(() => {
      cleanUp();
      reject(new Error("La conversion du HEIC prend trop de temps."));
    }, 45_000);

    function cleanUp() {
      clearTimeout(timeout);
      signal.removeEventListener("abort", abort);
      worker.terminate();
    }

    function abort() {
      cleanUp();
      reject(signal.reason);
    }

    function fail() {
      cleanUp();
      reject(new Error("Le moteur de conversion HEIC n’a pas pu fonctionner dans ce navigateur."));
    }

    signal.addEventListener("abort", abort, { once: true });
    worker.addEventListener("message", ({ data }: MessageEvent<WorkerResponse>) => {
      cleanUp();
      if ("error" in data) reject(new Error(data.error));
      else resolve(data);
    }, { once: true });
    worker.addEventListener("error", fail, { once: true });
    worker.addEventListener("messageerror", fail, { once: true });
    try {
      worker.postMessage({ file, ...limits });
    } catch {
      fail();
    }
  });
}
