import { afterEach, describe, expect, it, vi } from "vitest";

import { inspectWatermarkPdfInWorker, watermarkPdfInWorker } from "./WorkerPdfWatermarkEngine";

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
const options = { pages: [1, 2], position: "center", opacity: .35 } as const;

function worker() {
  if (!MockWorker.current) throw new Error("Worker absent.");
  return MockWorker.current;
}

describe("Worker de filigrane", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    MockWorker.current = null;
  });

  it("compte les pages et libère le Worker", async () => {
    vi.stubGlobal("Worker", MockWorker);
    const result = inspectWatermarkPdfInWorker(source, new AbortController().signal);
    expect(worker().postMessage).toHaveBeenCalledWith({ type: "inspect", file: source });
    worker().dispatchEvent(new MessageEvent("message", { data: { type: "inspected", count: 2 } }));
    await expect(result).resolves.toBe(2);
    expect(worker().terminate).toHaveBeenCalledOnce();
  });

  it("transmet les réglages et retourne le PDF généré", async () => {
    vi.stubGlobal("Worker", MockWorker);
    const png = new ArrayBuffer(16);
    const result = watermarkPdfInWorker(source, png, options, new AbortController().signal);
    expect(worker().postMessage).toHaveBeenCalledWith({ type: "watermark", file: source, png, options });
    const buffer = new ArrayBuffer(32);
    worker().dispatchEvent(new MessageEvent("message", { data: { type: "watermarked", buffer } }));
    await expect(result).resolves.toBe(buffer);
    expect(worker().terminate).toHaveBeenCalledOnce();
  });

  it("annule une opération en cours", async () => {
    vi.stubGlobal("Worker", MockWorker);
    const controller = new AbortController();
    const result = watermarkPdfInWorker(source, new ArrayBuffer(16), options, controller.signal);
    controller.abort();
    await expect(result).rejects.toMatchObject({ name: "AbortError" });
    expect(worker().terminate).toHaveBeenCalledOnce();
  });

  it("transmet l’erreur du document", async () => {
    vi.stubGlobal("Worker", MockWorker);
    const result = inspectWatermarkPdfInWorker(source, new AbortController().signal);
    worker().dispatchEvent(new MessageEvent("message", { data: { type: "error", message: "PDF invalide." } }));
    await expect(result).rejects.toThrow("PDF invalide.");
    expect(worker().terminate).toHaveBeenCalledOnce();
  });

  it("signale les erreurs de démarrage et libère le Worker", async () => {
    vi.stubGlobal("Worker", MockWorker);
    const result = inspectWatermarkPdfInWorker(source, new AbortController().signal);
    worker().dispatchEvent(new Event("error"));
    await expect(result).rejects.toThrow("Le moteur PDF local a rencontré une erreur.");
    expect(worker().terminate).toHaveBeenCalledOnce();
  });
});
