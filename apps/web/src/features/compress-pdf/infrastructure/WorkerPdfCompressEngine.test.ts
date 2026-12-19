import { afterEach, describe, expect, it, vi } from "vitest";

import { compressPdfInWorker, type CompressWorkerResponse } from "./WorkerPdfCompressEngine";

class FakeWorker extends EventTarget {
  static current: FakeWorker | undefined;
  readonly terminate = vi.fn();
  readonly postMessage = vi.fn();

  constructor() {
    super();
    FakeWorker.current = this;
  }

  respond(data: CompressWorkerResponse) {
    this.dispatchEvent(new MessageEvent("message", { data }));
  }
}

describe("compressPdfInWorker", () => {
  afterEach(() => {
    FakeWorker.current = undefined;
    vi.unstubAllGlobals();
  });

  it.each([new ArrayBuffer(16), null])("rend le résultat puis termine le Worker (%s)", async (buffer) => {
    vi.stubGlobal("Worker", FakeWorker);
    const file = new File([], "document.pdf");
    const pending = compressPdfInWorker(file, new AbortController().signal);
    const worker = FakeWorker.current!;
    expect(worker.postMessage).toHaveBeenCalledWith({ file, mode: "standard" });
    worker.respond({ type: "complete", buffer });
    await expect(pending).resolves.toBe(buffer);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("transmet le mode fort si l’utilisateur le sélectionne", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const file = new File([], "scan.pdf");
    const pending = compressPdfInWorker(file, new AbortController().signal, "strong");
    const worker = FakeWorker.current!;
    expect(worker.postMessage).toHaveBeenCalledWith({ file, mode: "strong" });
    worker.respond({ type: "complete", buffer: null });
    await expect(pending).resolves.toBeNull();
  });

  it("termine le Worker lorsque le traitement est annulé", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const controller = new AbortController();
    const pending = compressPdfInWorker(new File([], "document.pdf"), controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(FakeWorker.current?.terminate).toHaveBeenCalledOnce();
  });

  it("n’ouvre pas de Worker si la demande est déjà annulée", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    await expect(compressPdfInWorker(new File([], "document.pdf"), AbortSignal.abort()))
      .rejects.toMatchObject({ name: "AbortError" });
    expect(FakeWorker.current).toBeUndefined();
  });

  it("propage une erreur métier puis termine le Worker", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const pending = compressPdfInWorker(new File([], "document.pdf"), new AbortController().signal);
    const worker = FakeWorker.current!;
    worker.respond({ type: "error", message: "PDF invalide." });
    await expect(pending).rejects.toThrow("PDF invalide.");
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it.each(["error", "messageerror"])("termine le Worker sur un événement %s", async (type) => {
    vi.stubGlobal("Worker", FakeWorker);
    const pending = compressPdfInWorker(new File([], "document.pdf"), new AbortController().signal);
    const worker = FakeWorker.current!;
    worker.dispatchEvent(new Event(type));
    await expect(pending).rejects.toThrow("moteur PDF");
    expect(worker.terminate).toHaveBeenCalledOnce();
  });
});
