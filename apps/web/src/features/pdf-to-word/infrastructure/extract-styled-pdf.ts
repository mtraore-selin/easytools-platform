import type { PDFPageProxy, TextItem, TextStyle } from "pdfjs-dist/types/src/display/api";

import { waitForPdf, withLocalExtractionPdf } from "../../pdf-shared/local-extraction-pdf";
import { cleanWordText } from "../../word-shared/word-package";
import { layoutWordPage, type LocatedRun, type WordPage } from "./word-layout";

const maxCharacters = 2_000_000;
const portableFonts = new Map([
  ["Deja Vu Sans", "Arial"], ["Deja Vu Sans Condensed", "Arial"], ["Deja Vu Serif", "Times New Roman"],
  ["Deja Vu Sans Mono", "Courier New"], ["Noto Sans", "Arial"], ["Free Sans", "Arial"],
]);

function fontProperties(page: PDFPageProxy, fontName: string, style?: TextStyle) {
  const font = page.commonObjs.has(fontName) ? page.commonObjs.get(fontName) as {
    name?: string; bold?: boolean; italic?: boolean;
  } : undefined;
  const original = font?.name?.replace(/^[A-Z]{6}\+/, "") ?? "";
  const family = original.replace(/[-, ]?(?:semibold|demibold|extrabold|bold|black|medium|regular|roman|italic|oblique|PSMT|MT)+$/i, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[-_]/g, " ").trim();
  const fallback = style?.fontFamily === "serif" ? "Times New Roman"
    : style?.fontFamily === "monospace" ? "Courier New" : "Arial";
  return {
    font: portableFonts.get(family) ?? (family || fallback),
    bold: font?.bold || /bold|black|demi/i.test(original),
    italic: font?.italic || /italic|oblique/i.test(original),
  };
}

function colors(
  image: ImageData, scale: number, x: number, baseline: number, width: number, size: number, ascent: number,
): { color?: string; shading?: string } {
  const left = Math.max(0, Math.floor(x * scale));
  const right = Math.min(image.width, Math.ceil((x + width) * scale));
  const top = Math.max(0, Math.floor((baseline - size * ascent) * scale));
  const bottom = Math.min(image.height, Math.ceil((baseline + size * .16) * scale));
  if (right <= left || bottom <= top) return {};
  const step = Math.max(1, Math.floor(Math.sqrt((right - left) * (bottom - top) / 2_500)));
  const samples = new Map<number, { count: number; red: number; green: number; blue: number }>();
  for (let row = top; row < bottom; row += step) {
    for (let column = left; column < right; column += step) {
      const index = (row * image.width + column) * 4;
      const [red, green, blue] = [image.data[index], image.data[index + 1], image.data[index + 2]];
      const key = ((red >> 4) << 8) | ((green >> 4) << 4) | (blue >> 4);
      const existing = samples.get(key);
      if (existing) existing.count++;
      else samples.set(key, { count: 1, red, green, blue });
    }
  }
  const ranked = [...samples.values()].sort((a, b) => b.count - a.count);
  const background = ranked[0];
  if (!background) return {};
  const distance = (sample: typeof background) => Math.abs(sample.red - background.red)
    + Math.abs(sample.green - background.green) + Math.abs(sample.blue - background.blue);
  const foreground = ranked.find((sample) => sample.count >= Math.max(2, background.count * .025) && distance(sample) > 85)
    ?? ranked.slice(1).sort((a, b) => distance(b) - distance(a)).find((sample) => distance(sample) > 110);
  if (!foreground) return {};
  const hex = ({ red, green, blue }: typeof background) =>
    [red, green, blue].map((channel) => channel.toString(16).padStart(2, "0")).join("").toUpperCase();
  return {
    color: hex(foreground),
    shading: background.red < 245 || background.green < 245 || background.blue < 245 ? hex(background) : undefined,
  };
}

export async function extractStyledPdf(
  file: File,
  signal: AbortSignal,
  onPage: (page: number, total: number) => void,
  mode: "styled" | "geometry" = "styled",
): Promise<{ pages: WordPage[]; pageNumbers: number[]; totalPages: number }> {
  const canvas = document.createElement("canvas");
  try {
    return await withLocalExtractionPdf(file, signal, async (pdf, pdfjs, operation) => {
      const pages: WordPage[] = [];
      const pageNumbers: number[] = [];
      let characters = 0;
      for (let number = 1; number <= pdf.numPages; number++) {
        onPage(number, pdf.numPages);
        const page = await waitForPdf(pdf.getPage(number), operation);
        try {
          const text = await waitForPdf(page.getTextContent(), operation);
          const items = text.items.filter((item): item is TextItem => "str" in item && item.str.length > 0);
          if (!items.some(({ str }) => str.trim())) continue;
          characters += items.reduce((total, item) => total + item.str.length, 0);
          if (characters > maxCharacters) throw new Error("Le texte dépasse la limite de 2 millions de caractères.");

          const unit = page.getViewport({ scale: 1 });
          const longest = Math.max(unit.width, unit.height);
          if (!Number.isFinite(longest) || longest <= 0) throw new Error("Dimensions de page invalides.");
          const viewport = page.getViewport({ scale: Math.min(1, 1584 / longest) });
          const scale = Math.min(2, 1_800 / Math.max(viewport.width, viewport.height));
          let pixels: ImageData | undefined;
          if (mode === "styled") {
            canvas.width = Math.max(1, Math.ceil(viewport.width * scale));
            canvas.height = Math.max(1, Math.ceil(viewport.height * scale));
            const context = canvas.getContext("2d", { willReadFrequently: true });
            const render = page.render({ canvas, viewport, transform: [scale, 0, 0, scale, 0, 0] });
            const cancel = () => render.cancel();
            operation.addEventListener("abort", cancel, { once: true });
            try {
              await waitForPdf(render.promise, operation);
            } finally {
              operation.removeEventListener("abort", cancel);
            }
            pixels = context?.getImageData(0, 0, canvas.width, canvas.height);
          }
          const fonts = new Map<string, ReturnType<typeof fontProperties>>();
          const fragments = items.map<LocatedRun | null>((item) => {
            const transform = pdfjs.Util.transform(viewport.transform, item.transform);
            const size = Math.max(1, Math.hypot(transform[2], transform[3]));
            if (mode === "geometry" && Math.abs(transform[1]) >= size * .1) return null;
            const x = transform[4];
            const y = transform[5];
            const width = Math.abs(item.width) * viewport.scale;
            const style = text.styles[item.fontName];
            let font = fonts.get(item.fontName);
            if (!font) {
              font = mode === "styled" ? fontProperties(page, item.fontName, style) : { font: "", bold: false, italic: false };
              fonts.set(item.fontName, font);
            }
            const ascent = style?.ascent;
            const paint = pixels && item.str.trim() && Math.abs(transform[1]) < size * .1
              ? colors(pixels, scale, x, y, width, size, ascent && ascent > 0 ? ascent : .8) : {};
            return { text: cleanWordText(item.str), x, y, right: x + width, size, ...font, ...paint };
          }).filter((run): run is LocatedRun => !!run?.text && [run.x, run.y, run.right, run.size].every(Number.isFinite));
          if (fragments.some(({ text }) => text.trim())) {
            pages.push(layoutWordPage(viewport.width, viewport.height, fragments, mode === "geometry"));
            pageNumbers.push(number);
          }
        } finally {
          page.cleanup();
        }
      }
      return { pages, pageNumbers, totalPages: pdf.numPages };
    }, { fontExtraProperties: mode === "styled", maxImageSize: 24_000_000 });
  } finally {
    canvas.width = canvas.height = 0;
  }
}
