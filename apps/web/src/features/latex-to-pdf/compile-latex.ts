import { BusyTexRunner, PdfLatex } from "texlyre-busytex";

export async function compileLatex(source: string, signal: AbortSignal, onCompile: () => void) {
  const stop = AbortSignal.any([signal, AbortSignal.timeout(180_000)]);
  stop.throwIfAborted();
  const base = new URL("/latex/busytex", window.location.origin).href;
  const runner = new BusyTexRunner({
    busytexBasePath: base,
    preloadDataPackages: [`${base}/texlive-basic.js`],
    initRetries: 0,
  });
  const interrupted = Promise.withResolvers<never>();
  const abort = () => interrupted.reject(stop.reason);
  stop.addEventListener("abort", abort, { once: true });
  try {
    await Promise.race([runner.initialize(true), interrupted.promise]);
    onCompile();
    const result = await Promise.race([
      new PdfLatex(runner).compile({ input: source, shellEscape: false, rerun: true }),
      interrupted.promise,
    ]);
    return {
      pdf: result.success && result.pdf?.length
        ? new Blob([new Uint8Array(result.pdf)], { type: "application/pdf" })
        : null,
      log: result.log.slice(-12_000),
    };
  } finally {
    stop.removeEventListener("abort", abort);
    runner.terminate();
  }
}
