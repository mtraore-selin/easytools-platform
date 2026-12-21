const svgNamespace = "http://www.w3.org/2000/svg";
const pixelsPerUnit: Record<string, number> = {
  px: 1, in: 96, cm: 96 / 2.54, mm: 96 / 25.4, q: 96 / 101.6, pt: 96 / 72, pc: 16,
};

function readLength(value: string | null): number | undefined {
  const match = value?.trim().match(/^([+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(px|in|cm|mm|q|pt|pc)?$/i);
  if (!match) return;
  const length = Number(match[1]) * pixelsPerUnit[match[2]?.toLowerCase() ?? "px"];
  return length > 0 ? length : undefined;
}

export function readSvgImage(markup: string) {
  if (/<!DOCTYPE/i.test(markup)) throw new Error("Ce SVG contient une déclaration DOCTYPE. Exportez-le à nouveau au format SVG simple.");
  const svgDocument = new DOMParser().parseFromString(markup, "image/svg+xml");
  const root = svgDocument.documentElement;
  if (root.localName !== "svg" || root.namespaceURI !== svgNamespace
    || svgDocument.getElementsByTagNameNS("http://www.mozilla.org/newlayout/xml/parsererror.xml", "parsererror").length) {
    throw new Error("Impossible de lire ce SVG. Vérifiez que le fichier est une image SVG valide.");
  }

  const svg = root as unknown as SVGSVGElement;
  const width = readLength(svg.style.width || svg.getAttribute("width"));
  const height = readLength(svg.style.height || svg.getAttribute("height"));
  const viewBox = svg.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
  const [, , viewWidth = 0, viewHeight = 0] = viewBox ?? [];
  if (viewBox?.length === 4 && viewBox.every(Number.isFinite) && viewWidth > 0 && viewHeight > 0) {
    return {
      svg,
      width: width ?? (height === undefined ? viewWidth : height * viewWidth / viewHeight),
      height: height ?? (width === undefined ? viewHeight : width * viewHeight / viewWidth),
    };
  }
  return { svg, width: width ?? 300, height: height ?? 150 };
}
