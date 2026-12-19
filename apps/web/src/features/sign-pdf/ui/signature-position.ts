import type { SignaturePlacement } from "../domain/sign-pdf";

type Size = { readonly width: number; readonly height: number };
type Point = { readonly x: number; readonly y: number };
type Box = Point & Size;
type View = Size & { convertToPdfPoint(x: number, y: number): number[] };

export function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function signatureBox(view: Size, image: Size, percent: number, anchor: Point): Box {
  const aspect = (image.height / image.width) * (view.width / view.height);
  const width = Math.min(percent / 100, .3 / aspect);
  const height = width * aspect;
  return { x: anchor.x * (1 - width), y: anchor.y * (1 - height), width, height };
}

export function pdfPlacement(pageNumber: number, view: View, box: Box): SignaturePlacement {
  const left = box.x * view.width;
  const right = (box.x + box.width) * view.width;
  const top = box.y * view.height;
  const bottom = (box.y + box.height) * view.height;
  const [x, y] = view.convertToPdfPoint(left, bottom);
  const [rx, ry] = view.convertToPdfPoint(right, bottom);
  const [tx, ty] = view.convertToPdfPoint(left, top);
  return {
    pageNumber,
    x,
    y,
    width: Math.hypot(rx - x, ry - y),
    height: Math.hypot(tx - x, ty - y),
    angle: Math.round(Math.atan2(ry - y, rx - x) / (Math.PI / 2)) * 90,
  };
}
