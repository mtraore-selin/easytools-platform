import { afterEach, describe, expect, it, vi } from "vitest";

import { inspectSignPdfInWorker, signPdfInWorker } from "./WorkerPdfSignEngine";

class MockWorker extends EventTarget {
  static current: MockWorker | null = null;
  readonly terminate = vi.fn();
  readonly postMessage = vi.fn();

  constructor() {
    super();
    MockWorker.current = this;
  }
}

const source = new File(["%PDF-"], "source.pdf");
const placement = { pageNumber: 1, x: 10, y: 10, width: 20, height: 10, angle: 0 };

function worker() {
  if (!MockWorker.current) throw new Error("Worker absent.");
  return MockWorker.current;
}

describe("Worker de signature", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    MockWorker.current = null;
  });

  it("compte les pages et libère le Worker", async () => {
    vi.stubGlobal("Worker", MockWorker);
    const result = inspectSignPdfInWorker(source, new AbortController().signal);
    expect(worker().postMessage).toHaveBeenCalledWith({ type: "inspect", file: source });
    worker().dispatchEvent(new MessageEvent("message", { data: { type: "inspected", count: 2 } }));
    await expect(result).resolves.toBe(2);
    expect(worker().terminate).toHaveBeenCalledOnce();
  });

  it("transmet la signature sans détacher les octets et retourne le PDF", async () => {
    vi.stubGlobal("Worker", MockWorker);
    const png = new ArrayBuffer(16);
    const result = signPdfInWorker(source, png, placement, new AbortController().signal);
    expect(worker().postMessage).toHaveBeenCalledWith({ type: "sign", file: source, png, placement });
    const buffer = new ArrayBuffer(32);
    worker().dispatchEvent(new MessageEvent("message", { data: { type: "signed", buffer } }));
    await expect(result).resolves.toBe(buffer);
    expect(worker().terminate).toHaveBeenCalledOnce();
  });

  it("annule une opération en cours", async () => {
    vi.stubGlobal("Worker", MockWorker);
    const controller = new AbortController();
    const result = signPdfInWorker(source, new ArrayBuffer(16), placement, controller.signal);
    controller.abort();
    await expect(result).rejects.toMatchObject({ name: "AbortError" });
    expect(worker().terminate).toHaveBeenCalledOnce();
  });

  it("transmet l’erreur du moteur", async () => {
    vi.stubGlobal("Worker", MockWorker);
    const result = inspectSignPdfInWorker(source, new AbortController().signal);
    worker().dispatchEvent(new MessageEvent("message", { data: { type: "error", message: "PDF invalide." } }));
    await expect(result).rejects.toThrow("PDF invalide.");
    expect(worker().terminate).toHaveBeenCalledOnce();
  });
});
