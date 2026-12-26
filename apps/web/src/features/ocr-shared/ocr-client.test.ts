import { afterEach, describe, expect, it, vi } from "vitest";

import { createOcrClient } from "./ocr-client";

class MockWorker extends EventTarget {
  static current: MockWorker | undefined;
  readonly terminate = vi.fn();
  readonly postMessage = vi.fn();

  constructor() {
    super();
    MockWorker.current = this;
  }
}

const image = new Blob([], { type: "image/png" });

describe("createOcrClient", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    MockWorker.current = undefined;
  });

  it("réutilise le même Worker entre deux pages, puis le ferme", async () => {
    vi.stubGlobal("Worker", MockWorker);
    const client = createOcrClient("fra", "pdf");
    const worker = MockWorker.current!;
    const signal = new AbortController().signal;
    const first = client.recognize(image, signal);
    expect(worker.postMessage).toHaveBeenCalledWith({ image, language: "fra", output: "pdf" });
    const layer = new ArrayBuffer(16);
    worker.dispatchEvent(new MessageEvent("message", { data: { type: "complete", text: "Bonjour", layer } }));
    await expect(first).resolves.toEqual({ text: "Bonjour", layer });
    const second = client.recognize(image, signal);
    worker.dispatchEvent(new MessageEvent("message", { data: { type: "complete", text: "", layer: null } }));
    await expect(second).resolves.toEqual({ text: "", layer: null });
    client.close();
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("transmet l’annulation ou l’échec du Worker", async () => {
    vi.stubGlobal("Worker", MockWorker);
    const client = createOcrClient("eng", "text");
    const worker = MockWorker.current!;
    const controller = new AbortController();
    const pending = client.recognize(image, controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    const failed = client.recognize(image, new AbortController().signal);
    worker.dispatchEvent(new MessageEvent("message", { data: { type: "error" } }));
    await expect(failed).rejects.toThrow("moteur de reconnaissance local");
    client.close();
  });
});
