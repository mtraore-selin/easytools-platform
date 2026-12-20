import { describe, expect, it, vi } from "vitest";

import type { PdfPreview } from "../../sign-pdf/infrastructure/pdf-preview";
import { scanPdfDifferences } from "./compare-pdf-pages";

function documentPreview(pageCount: number, width: number): PdfPreview {
  return {
    pageCount,
    close: vi.fn(),
    render: vi.fn(async (_page, canvas) => {
      canvas.width = canvas.height = 100;
      return { width: 100, height: 100, convertToPdfPoint: (x: number, y: number) => [x * width / 100, y * width / 100] };
    }),
  };
}

describe("scanPdfDifferences", () => {
  it("distingue un changement de format à proportions égales d’une page supplémentaire", async () => {
    const original = documentPreview(2, 200);
    const revised = documentPreview(3, 300);
    const onPage = vi.fn();
    const signal = new AbortController().signal;
    await expect(scanPdfDifferences({ original, revised }, signal, onPage)).resolves.toEqual(["size", "size", "added"]);
    expect(onPage.mock.calls).toEqual([[1, 3], [2, 3], [3, 3]]);
    expect(original.render).toHaveBeenCalledTimes(2);
    expect(revised.render).toHaveBeenCalledTimes(2);
  });

  it("signale un rendu en échec sans empêcher la détection des pages absentes", async () => {
    const original = documentPreview(2, 200);
    const revised = documentPreview(1, 200);
    vi.mocked(original.render).mockRejectedValueOnce(new Error("Page illisible"));
    await expect(scanPdfDifferences({ original, revised }, new AbortController().signal, vi.fn()))
      .resolves.toEqual(["unavailable", "removed"]);
  });
});
