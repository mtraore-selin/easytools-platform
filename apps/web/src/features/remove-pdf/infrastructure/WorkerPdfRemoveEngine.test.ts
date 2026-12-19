import { afterEach, describe, expect, it, vi } from "vitest";

import { extractPagesInWorker, inspectPdfInWorker, removePagesInWorker, reorderPagesInWorker, rotatePagesInWorker, type RemoveWorkerResponse } from "./WorkerPdfRemoveEngine";

class FakeWorker extends EventTarget {
  static current: FakeWorker | undefined;
  readonly terminate = vi.fn();
  readonly postMessage = vi.fn();

  constructor() {
    super();
    FakeWorker.current = this;
  }

  respond(data: RemoveWorkerResponse) {
    this.dispatchEvent(new MessageEvent("message", { data }));
  }
}

describe("WorkerPdfRemoveEngine", () => {
  afterEach(() => {
    FakeWorker.current = undefined;
    vi.unstubAllGlobals();
  });

  it("compte les pages et termine le Worker", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const file = new File([], "document.pdf");
    const pending = inspectPdfInWorker(file, new AbortController().signal);
    const worker = FakeWorker.current!;
    expect(worker.postMessage).toHaveBeenCalledWith({ type: "inspect", file });
    worker.respond({ type: "inspected", pageCount: 6 });
    await expect(pending).resolves.toBe(6);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("transmet les pages choisies et libère le Worker", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const file = new File([], "document.pdf");
    const pending = removePagesInWorker(file, [2, 4], new AbortController().signal);
    const worker = FakeWorker.current!;
    const buffer = new ArrayBuffer(16);
    expect(worker.postMessage).toHaveBeenCalledWith({ type: "remove", file, pages: [2, 4] });
    worker.respond({ type: "removed", buffer });
    await expect(pending).resolves.toBe(buffer);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("transmet le mode d’inspection et la demande d’extraction au Worker", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const file = new File([], "document.pdf");
    const signal = new AbortController().signal;
    const inspecting = inspectPdfInWorker(file, signal, "extract");
    const inspector = FakeWorker.current!;
    expect(inspector.postMessage).toHaveBeenCalledWith({ type: "inspect", file, mode: "extract" });
    inspector.respond({ type: "inspected", pageCount: 1 });
    await expect(inspecting).resolves.toBe(1);
    expect(inspector.terminate).toHaveBeenCalledOnce();

    const extracting = extractPagesInWorker(file, [1], signal);
    const worker = FakeWorker.current!;
    const buffer = new ArrayBuffer(16);
    expect(worker.postMessage).toHaveBeenCalledWith({ type: "extract", file, pages: [1] });
    worker.respond({ type: "extracted", buffer });
    await expect(extracting).resolves.toBe(buffer);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("termine le Worker lorsque l’opération est annulée", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const controller = new AbortController();
    const pending = inspectPdfInWorker(new File([], "document.pdf"), controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(FakeWorker.current?.terminate).toHaveBeenCalledOnce();
  });

  it("transmet le mode d’inspection et l’ordre de sortie au Worker", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const file = new File([], "document.pdf");
    const signal = new AbortController().signal;
    const inspecting = inspectPdfInWorker(file, signal, "reorder");
    const inspector = FakeWorker.current!;
    expect(inspector.postMessage).toHaveBeenCalledWith({ type: "inspect", file, mode: "reorder" });
    inspector.respond({ type: "inspected", pageCount: 3 });
    await expect(inspecting).resolves.toBe(3);

    const reordering = reorderPagesInWorker(file, [3, 1, 2], signal);
    const worker = FakeWorker.current!;
    const buffer = new ArrayBuffer(16);
    expect(worker.postMessage).toHaveBeenCalledWith({ type: "reorder", file, pages: [3, 1, 2] });
    worker.respond({ type: "reordered", buffer });
    await expect(reordering).resolves.toBe(buffer);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("n’ouvre pas de Worker si le signal est déjà annulé", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    await expect(inspectPdfInWorker(new File([], "document.pdf"), AbortSignal.abort()))
      .rejects.toMatchObject({ name: "AbortError" });
    expect(FakeWorker.current).toBeUndefined();
  });

  it("transmet le mode d’inspection et les rotations au Worker", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const file = new File([], "document.pdf");
    const signal = new AbortController().signal;
    const inspecting = inspectPdfInWorker(file, signal, "rotate");
    const inspector = FakeWorker.current!;
    expect(inspector.postMessage).toHaveBeenCalledWith({ type: "inspect", file, mode: "rotate" });
    inspector.respond({ type: "inspected", pageCount: 1 });
    await expect(inspecting).resolves.toBe(1);

    const rotating = rotatePagesInWorker(file, [90], signal);
    const worker = FakeWorker.current!;
    const buffer = new ArrayBuffer(16);
    expect(worker.postMessage).toHaveBeenCalledWith({ type: "rotate", file, rotations: [90] });
    worker.respond({ type: "rotated", buffer });
    await expect(rotating).resolves.toBe(buffer);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("propage une erreur métier", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const pending = inspectPdfInWorker(new File([], "document.pdf"), new AbortController().signal);
    FakeWorker.current!.respond({ type: "error", message: "PDF invalide." });
    await expect(pending).rejects.toThrow("PDF invalide.");
    expect(FakeWorker.current?.terminate).toHaveBeenCalledOnce();
  });

  it("termine le Worker sur une erreur interne", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const pending = inspectPdfInWorker(new File([], "document.pdf"), new AbortController().signal);
    FakeWorker.current!.dispatchEvent(new Event("error"));
    await expect(pending).rejects.toThrow("moteur PDF");
    expect(FakeWorker.current?.terminate).toHaveBeenCalledOnce();
  });
});
