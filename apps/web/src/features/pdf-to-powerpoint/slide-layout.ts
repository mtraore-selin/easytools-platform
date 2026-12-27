import type { WordPage, WordRun } from "../pdf-to-word/infrastructure/word-layout";

export const slideWidth = 40 / 3;
export const slideHeight = 7.5;
export const slideBackground = "F2F5FB";

export interface SlideBox {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface SlideTextBox extends SlideBox {
  readonly runs: readonly WordRun[];
}

export type PdfSlide =
  | { readonly kind: "image"; readonly page: SlideBox; readonly data: string }
  | { readonly kind: "text"; readonly page: SlideBox; readonly boxes: readonly SlideTextBox[] }
  | { readonly kind: "blank" };

export function fitPdfPage(width: number, height: number) {
  const scale = Math.min(slideWidth / width, slideHeight / height);
  const w = width * scale;
  const h = height * scale;
  return { page: { x: (slideWidth - w) / 2, y: (slideHeight - h) / 2, w, h }, scale };
}

export function layoutPdfSlide(source: WordPage): PdfSlide {
  const { page, scale } = fitPdfPage(source.width, source.height);
  const boxes = source.lines.flatMap((line): SlideTextBox[] => {
    const columns: WordRun[][] = [[]];
    for (const run of line.runs) {
      if (run.text === "\t") columns.push([]);
      else columns[columns.length - 1].push(run);
    }
    const starts = [line.x, ...line.tabs];
    return columns.flatMap((runs, index): SlideTextBox[] => {
      const left = Math.max(0, starts[index]);
      if (left >= source.width || !runs.some(({ text }) => text.trim())) return [];
      const largest = runs.reduce((size, run) => Math.max(size, run.size), 1);
      const top = Math.max(0, line.baseline - largest);
      if (top >= source.height) return [];
      const right = Math.min(source.width, starts[index + 1] ?? source.width);
      return [{
        x: page.x + left * scale,
        y: page.y + top * scale,
        w: Math.max(.01, (right - left) * scale),
        h: Math.max(.01, Math.min(source.height - top, largest * 1.25) * scale),
        runs: runs.map((run) => ({ ...run, size: run.size * scale * 72 })),
      }];
    });
  });
  return { kind: "text", page, boxes };
}
