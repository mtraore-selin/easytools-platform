import type { TextContent } from "pdfjs-dist/types/src/display/api";
import type { PageViewport } from "pdfjs-dist/types/src/display/page_viewport";
import type { PdfJs } from "./local-extraction-pdf";

export interface PositionedPdfText {
  readonly text: string;
  readonly left: number;
  readonly top: number;
  readonly size: number;
  readonly angle: number;
  readonly stretch: number;
  readonly direction: "ltr" | "rtl";
  readonly endOfLine: boolean;
}

export function positionPdfText(
  content: TextContent, viewport: PageViewport, canvas: HTMLCanvasElement, pdfjs: PdfJs,
): PositionedPdfText[] {
  const scaleX = canvas.width / viewport.width;
  const scaleY = canvas.height / viewport.height;
  const context = canvas.getContext("2d");
  context?.save();
  try {
    return content.items.flatMap((item): PositionedPdfText[] => {
      if (!("str" in item)) return [];
      if (!item.str) return item.hasEOL
        ? [{ text: "", left: 0, top: 0, size: 1, angle: 0, stretch: 1, direction: "ltr", endOfLine: true }] : [];
      const [a, b, c, d, x, y] = pdfjs.Util.transform(viewport.transform, item.transform);
      const style = content.styles[item.fontName];
      const angle = Math.atan2(b, a) + (style?.vertical ? Math.PI / 2 : 0);
      const height = Math.hypot(c, d);
      const ascent = height * (style?.ascent ?? (style?.descent === undefined ? .8 : 1 + style.descent));
      const size = height * scaleY;
      const left = (x + ascent * Math.sin(angle)) * scaleX;
      const top = (y - ascent * Math.cos(angle)) * scaleY;
      if (![size, left, top, angle].every(Number.isFinite) || size <= 0) return [];
      if (context) context.font = `${size}px sans-serif`;
      const measured = context?.measureText(item.str).width ?? 0;
      const width = Math.abs(style?.vertical ? item.height : item.width) * viewport.scale * scaleX;
      const stretch = measured && Number.isFinite(width) && width > 0 ? Math.max(.05, Math.min(20, width / measured)) : 1;
      return [{ text: item.str, left, top, size, angle, stretch,
        direction: item.dir === "rtl" ? "rtl" : "ltr", endOfLine: item.hasEOL }];
    });
  } finally { context?.restore(); }
}
