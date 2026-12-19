import type { PDFPage } from "pdf-lib";

export function getVisiblePageBox(page: PDFPage) {
  const crop = page.getCropBox();
  const media = page.getMediaBox();
  const left = Math.max(crop.x, media.x);
  const right = Math.min(crop.x + crop.width, media.x + media.width);
  const bottom = Math.max(crop.y, media.y);
  const top = Math.min(crop.y + crop.height, media.y + media.height);
  if (left >= right || bottom >= top || ![left, right, bottom, top].every(Number.isFinite)) {
    throw new Error("Dimensions de page invalides.");
  }
  const rotation = (page.getRotation().angle % 360 + 360) % 360;
  const swapsAxes = rotation === 90 || rotation === 270;
  return {
    width: swapsAxes ? top - bottom : right - left,
    height: swapsAxes ? right - left : top - bottom,
    rotation,
    // Convert a point measured from the displayed top-left corner to native PDF coordinates.
    toPdfPoint(x: number, y: number): [number, number] {
      switch (rotation) {
        case 0: return [left + x, top - y];
        case 90: return [left + y, bottom + x];
        case 180: return [right - x, bottom + y];
        case 270: return [right - y, top - x];
        default: throw new Error("Rotation de page invalide.");
      }
    },
  };
}
