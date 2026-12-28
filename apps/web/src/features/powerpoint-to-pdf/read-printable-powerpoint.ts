import { BASE_CSS, listSlides, PptxError, PptxPackage, renderPresentation } from "@meshesha/pptxjs";
import { powerpointToPdfTool } from "@easytools/tool-manifest";

export interface PrintablePowerPoint {
  readonly width: number;
  readonly height: number;
  readonly css: string;
  readonly slides: readonly { readonly number: number; readonly html: string }[];
  readonly incomplete: boolean;
}

export type PowerPointProgress = (done: number, total: number) => void;

export const invalidPowerPoint = "Impossible de lire cette présentation. Choisissez un fichier PPTX valide et sans mot de passe.";

const types = "application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml";

export function readPrintablePowerPoint(bytes: ArrayBuffer, onProgress: PowerPointProgress): PrintablePowerPoint {
  const pkg = PptxPackage.fromBytes(bytes, { maxUncompressedSize: 50 * 1024 * 1024, maxEntries: 5_000 });
  if (!pkg.text("[Content_Types].xml")?.includes(types) || !pkg.has("ppt/presentation.xml")) {
    throw new Error(invalidPowerPoint);
  }
  const slides = listSlides(pkg);
  if (slides.length > powerpointToPdfTool.limits.maxPages) throw new Error("La présentation dépasse la limite de 200 diapositives.");
  if (!slides.some(({ hidden }) => !hidden)) throw new Error("La présentation ne contient aucune diapositive visible.");

  let incomplete = false;
  const result = renderPresentation(pkg, {
    skipHiddenSlides: true, mediaProcess: false, externalMedia: false, idPrefix: "print-pptx",
    onWarning: () => { incomplete = true; },
    onProgress,
  });
  const { width, height } = result;
  if (![width, height].every((value) => Number.isFinite(value) && value >= 1 && value <= 8_192) || !result.slides.length) {
    throw new Error("Impossible de préparer des diapositives de ces dimensions.");
  }
  return {
    width, height, css: BASE_CSS + result.css,
    slides: result.slides.map(({ number, html }) => ({ number, html })),
    incomplete: incomplete || result.slides.some(({ error }) => !!error),
  };
}

export function powerpointReadError(reason: unknown): string {
  if (reason instanceof PptxError) {
    return reason.code === "LIMIT_EXCEEDED" ? "La présentation est trop volumineuse une fois décompressée." : invalidPowerPoint;
  }
  return reason instanceof Error ? reason.message : invalidPowerPoint;
}
