import { pageMaskScale, type PageMaskBounds } from "../../number-pdf/domain/page-mask";

export function getRedactionPixels(bounds: PageMaskBounds, width: number, height: number) {
  const left = Math.floor(bounds.left * width / pageMaskScale);
  const top = Math.floor(bounds.top * height / pageMaskScale);
  const right = Math.ceil(bounds.right * width / pageMaskScale);
  const bottom = Math.ceil(bounds.bottom * height / pageMaskScale);
  return { left, top, width: right - left, height: bottom - top };
}
