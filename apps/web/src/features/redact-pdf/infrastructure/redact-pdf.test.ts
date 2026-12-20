import { afterEach, describe, expect, it, vi } from "vitest";

import type { PdfPreview } from "../../sign-pdf/infrastructure/pdf-preview";
import { redactPdf } from "./redact-pdf";

const mask = { bounds: { left: 100, top: 100, right: 200, bottom: 200 }, pages: [1] };

describe("redactPdf", () => {
  afterEach(() => vi.restoreAllMocks());

  it("refuse les zones qui désignent une page inexistante avant tout rendu", async () => {
    const preview: PdfPreview = { pageCount: 2, render: vi.fn(), close: vi.fn() };
    const signal = new AbortController().signal;
    await expect(redactPdf(preview, [{ ...mask, pages: [3] }], signal, vi.fn())).rejects.toThrow("zone valide");
    expect(preview.render).not.toHaveBeenCalled();
  });

  it("interrompt l’export si une page ne peut pas être rendue", async () => {
    const preview: PdfPreview = {
      pageCount: 2, render: vi.fn().mockRejectedValue(new Error("Page illisible.")), close: vi.fn(),
    };
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as CanvasRenderingContext2D);
    const onPage = vi.fn();
    await expect(redactPdf(preview, [mask], new AbortController().signal, onPage)).rejects.toThrow("Page illisible.");
    expect(onPage.mock.calls).toEqual([[1, 2]]);
    expect(preview.render).toHaveBeenCalledOnce();
    expect(getContext.mock.contexts[0]).toMatchObject({ width: 0, height: 0 });
  });
});
