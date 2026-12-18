import { afterEach, describe, expect, it, vi } from "vitest";

import { WorkerPdfSplitEngine } from "./WorkerPdfSplitEngine";

class FakeWorker {
  static latest: FakeWorker | undefined;

  readonly listeners = new Map<string, EventListener[]>();
  readonly messages: unknown[] = [];
  terminated = false;

  constructor() {
    FakeWorker.latest = this;
  }

  addEventListener(type: string, listener: EventListener): void {
    const listeners = this.listeners.get(type) ?? [];
    listeners.push(listener);
    this.listeners.set(type, listeners);
  }

  postMessage(message: unknown): void {
    this.messages.push(message);
  }

  terminate(): void {
    this.terminated = true;
  }

  emitMessage(data: unknown): void {
    const event = new MessageEvent("message", { data });
    for (const listener of this.listeners.get("message") ?? []) listener(event);
  }
}

function currentWorker(): FakeWorker {
  if (!FakeWorker.latest) throw new Error("Le Worker n’a pas été créé");
  return FakeWorker.latest;
}

describe("WorkerPdfSplitEngine", () => {
  afterEach(() => {
    FakeWorker.latest = undefined;
    vi.unstubAllGlobals();
  });

  it("inspecte le PDF dans le Worker et libère celui-ci après la réponse", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const file = new File(["%PDF-test"], "source.pdf");
    const pending = new WorkerPdfSplitEngine().inspect(file);
    const worker = currentWorker();
    expect(worker.messages).toEqual([{ type: "inspect", file }]);
    worker.emitMessage({ type: "inspected", validation: { errors: [], pageCount: 4 } });
    await expect(pending).resolves.toEqual({ errors: [], pageCount: 4 });
    expect(worker.terminated).toBe(true);
  });

  it("transmet la progression et reconstitue les deux blobs reçus", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const progress: number[] = [];
    const file = new File(["%PDF-test"], "source.pdf", {
      type: "application/pdf",
    });
    const resultPromise = new WorkerPdfSplitEngine().split(file, 1, {
      onProgress: ({ completedParts }) => progress.push(completedParts),
    });
    const worker = currentWorker();

    expect(worker.messages).toEqual([{ type: "split", file, splitAfterPage: 1 }]);
    worker.emitMessage({
      type: "progress",
      progress: { completedParts: 1, totalParts: 2 },
    });
    worker.emitMessage({
      type: "complete",
      firstBuffer: new Uint8Array([1]).buffer,
      secondBuffer: new Uint8Array([2]).buffer,
    });

    const [first, second] = await resultPromise;
    expect(progress).toEqual([1]);
    expect(first.type).toBe("application/pdf");
    expect(second.type).toBe("application/pdf");
    expect(new Uint8Array(await first.arrayBuffer())).toEqual(new Uint8Array([1]));
    expect(new Uint8Array(await second.arrayBuffer())).toEqual(new Uint8Array([2]));
    expect(worker.terminated).toBe(true);
  });

  it("termine le Worker et rejette avec AbortError en cas d'annulation", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const controller = new AbortController();
    const resultPromise = new WorkerPdfSplitEngine().split(
      new File(["%PDF-test"], "source.pdf"),
      1,
      { signal: controller.signal },
    );
    const worker = currentWorker();

    controller.abort();

    await expect(resultPromise).rejects.toMatchObject({ name: "AbortError" });
    expect(worker.terminated).toBe(true);
  });

  it("ne démarre pas le traitement avec un signal déjà annulé", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const controller = new AbortController();
    controller.abort();

    await expect(
      new WorkerPdfSplitEngine().split(
        new File(["%PDF-test"], "source.pdf"),
        1,
        { signal: controller.signal },
      ),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(currentWorker().messages).toEqual([]);
    expect(currentWorker().terminated).toBe(true);
  });

  it("propage une erreur métier envoyée par le Worker", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const resultPromise = new WorkerPdfSplitEngine().split(
      new File(["%PDF-test"], "source.pdf"),
      1,
    );
    const worker = currentWorker();

    worker.emitMessage({ type: "error", message: "Point invalide" });

    await expect(resultPromise).rejects.toThrow("Point invalide");
    expect(worker.terminated).toBe(true);
  });
});
