import { powerpointToPdfTool } from "@easytools/tool-manifest";
import type { PowerPointProgress, PrintablePowerPoint } from "./read-printable-powerpoint";

export type PowerPointMessage =
  | { kind: "progress"; done: number; total: number }
  | { kind: "ready"; presentation: PrintablePowerPoint }
  | { kind: "error"; message: string };

export async function preparePowerPoint(file: File, signal: AbortSignal, progress: PowerPointProgress) {
  if (file.size > powerpointToPdfTool.limits.maxFileBytes) throw new Error("La présentation dépasse 25 Mo.");
  const bytes = await file.arrayBuffer();
  signal.throwIfAborted();
  const worker = new Worker(new URL("./powerpoint-print.worker.ts", import.meta.url), { type: "module" });
  let abort: (() => void) | undefined;
  try {
    return await new Promise<PrintablePowerPoint>((resolve, reject) => {
      abort = () => reject(signal.reason);
      signal.addEventListener("abort", abort, { once: true });
      const workerError = () => reject(new Error("Le moteur d’aperçu PowerPoint n’a pas pu démarrer."));
      worker.onerror = workerError;
      worker.onmessageerror = workerError;
      worker.onmessage = ({ data }: MessageEvent<PowerPointMessage>) => {
        if (data.kind === "progress") {
          progress(data.done, data.total);
          return;
        }
        if (data.kind === "ready") resolve(data.presentation);
        else reject(new Error(data.message));
      };
      worker.postMessage(bytes, [bytes]);
    });
  } finally {
    if (abort) signal.removeEventListener("abort", abort);
    worker.terminate();
  }
}
