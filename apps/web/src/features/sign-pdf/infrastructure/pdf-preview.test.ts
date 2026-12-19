import { afterEach, describe, expect, it, vi } from "vitest";

import { openPdfPreview } from "./pdf-preview";

const pdfjs = vi.hoisted(() => ({
  getDocument: vi.fn(),
  create: vi.fn(),
}));

vi.mock("pdfjs-dist", () => ({
  getDocument: pdfjs.getDocument,
  PDFWorker: { create: pdfjs.create },
}));

class FakeWorker extends EventTarget {
  static latest: FakeWorker;
  readonly terminate = vi.fn();

  constructor() {
    super();
    FakeWorker.latest = this;
  }
}

function setup(renderPromise: Promise<void> = Promise.resolve()) {
  vi.stubGlobal("Worker", FakeWorker);
  const cancel = vi.fn();
  const render = vi.fn().mockReturnValue({ promise: renderPromise, cancel });
  const getViewport = vi.fn(({ scale }: { scale: number }) => ({
    width: 2400 * scale,
    height: 1599 * scale,
    convertToPdfPoint: (x: number, y: number) => [x / scale, 1599 - y / scale],
  }));
  const getPage = vi.fn().mockResolvedValue({ getViewport, render });
  const destroy = vi.fn().mockResolvedValue(undefined);
  pdfjs.create.mockReturnValue({ destroy: vi.fn() });
  pdfjs.getDocument.mockReturnValue({ promise: Promise.resolve({ getPage }), destroy });
  return { cancel, destroy, getPage, render };
}

describe("openPdfPreview", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("borne le rendu et convertit les pixels du canevas en coordonnées PDF", async () => {
    const { getPage, render, destroy } = setup();
    const signal = new AbortController().signal;
    const preview = await openPdfPreview(new File(["pdf"], "rapport.pdf"), signal);
    const canvas = document.createElement("canvas");
    const page = await preview.render(2, canvas, signal);

    expect(getPage).toHaveBeenCalledWith(2);
    expect(render).toHaveBeenCalledWith(expect.objectContaining({ canvas }));
    expect([page.width, page.height]).toEqual([1200, 800]);
    expect([canvas.width, canvas.height]).toEqual([1200, 800]);
    expect(page.convertToPdfPoint(1200, 800)).toEqual([2400, 0]);
    expect(pdfjs.getDocument).toHaveBeenCalledWith(expect.objectContaining({
      useWorkerFetch: false, useWasm: false, enableXfa: false,
    }));

    preview.close();
    await vi.waitFor(() => expect(FakeWorker.latest.terminate).toHaveBeenCalledOnce());
    expect(destroy).toHaveBeenCalledOnce();
  });

  it("annule une page en cours de rendu et permet de demander la suivante", async () => {
    const pending = Promise.withResolvers<void>();
    const { cancel, render } = setup(pending.promise);
    cancel.mockImplementation(() => pending.reject(new Error("Rendu annulé.")));
    render.mockReturnValueOnce({ promise: pending.promise, cancel })
      .mockReturnValueOnce({ promise: Promise.resolve(), cancel: vi.fn() });
    const preview = await openPdfPreview(new File(["pdf"], "rapport.pdf"), new AbortController().signal);
    const canvas = document.createElement("canvas");
    const controller = new AbortController();
    const first = preview.render(1, canvas, controller.signal);
    const failed = expect(first).rejects.toHaveProperty("name", "AbortError");
    await vi.waitFor(() => expect(render).toHaveBeenCalledOnce());
    controller.abort();
    await failed;
    await expect(preview.render(2, canvas, new AbortController().signal)).resolves.toHaveProperty("height", 800);
    expect(cancel).toHaveBeenCalledOnce();
    preview.close();
  });
});
