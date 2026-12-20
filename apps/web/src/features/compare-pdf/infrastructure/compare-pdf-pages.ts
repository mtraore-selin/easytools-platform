import type { PdfPreview, PdfPreviewPage } from "../../sign-pdf/infrastructure/pdf-preview";
import { markPixelDifferences, type PageDifference } from "../domain/page-differences";

export interface PdfComparison {
  readonly original: PdfPreview;
  readonly revised: PdfPreview;
}

function visibleSize(page: PdfPreviewPage) {
  const [x, y] = page.convertToPdfPoint(0, 0);
  const [rightX, rightY] = page.convertToPdfPoint(page.width, 0);
  const [bottomX, bottomY] = page.convertToPdfPoint(0, page.height);
  return [Math.hypot(rightX - x, rightY - y), Math.hypot(bottomX - x, bottomY - y)];
}

export async function comparePdfPage(
  { original, revised }: PdfComparison,
  page: number,
  left: HTMLCanvasElement,
  right: HTMLCanvasElement,
  signal: AbortSignal,
  overlay?: HTMLCanvasElement,
): Promise<PageDifference> {
  const resolution = overlay ? 1200 : 600;
  const [oldPage, newPage] = await Promise.allSettled([
    page <= original.pageCount && original.render(page, left, signal, resolution),
    page <= revised.pageCount && revised.render(page, right, signal, resolution),
  ]);
  signal.throwIfAborted();
  if (oldPage.status === "rejected" || newPage.status === "rejected") return "unavailable";
  if (!oldPage.value) return "added";
  if (!newPage.value) return "removed";
  const oldSize = visibleSize(oldPage.value);
  const newSize = visibleSize(newPage.value);
  if (oldSize.some((dimension, index) => Math.abs(dimension - newSize[index]) > .01)
    || left.width !== right.width || left.height !== right.height) return "size";

  const originalContext = left.getContext("2d");
  const revisedContext = right.getContext("2d");
  if (!originalContext || !revisedContext) return "unavailable";
  const oldPixels = originalContext.getImageData(0, 0, left.width, left.height);
  const newPixels = revisedContext.getImageData(0, 0, right.width, right.height);
  const overlayContext = overlay?.getContext("2d");
  const marked = overlayContext?.createImageData(right.width, right.height);
  const changed = markPixelDifferences(oldPixels.data, newPixels.data, marked?.data);
  if (changed && overlay && overlayContext && marked) {
    overlay.width = right.width;
    overlay.height = right.height;
    overlayContext.putImageData(marked, 0, 0);
  }
  return changed ? "changed" : "same";
}

export async function scanPdfDifferences(
  comparison: PdfComparison,
  signal: AbortSignal,
  onPage: (page: number, total: number) => void,
): Promise<readonly PageDifference[]> {
  const total = Math.max(comparison.original.pageCount, comparison.revised.pageCount);
  const left = document.createElement("canvas");
  const right = document.createElement("canvas");
  const results: PageDifference[] = [];
  try {
    for (let page = 1; page <= total; page++) {
      signal.throwIfAborted();
      onPage(page, total);
      if (page > comparison.original.pageCount) results.push("added");
      else if (page > comparison.revised.pageCount) results.push("removed");
      else results.push(await comparePdfPage(comparison, page, left, right, signal));
    }
    return results;
  } finally {
    left.width = left.height = right.width = right.height = 0;
  }
}
