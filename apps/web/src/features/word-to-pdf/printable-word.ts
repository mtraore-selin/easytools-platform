import { wordToPdfTool } from "@easytools/tool-manifest";
import type { HElement, Options } from "docx-preview";
import { readDocumentZip } from "../document-print/read-document-zip";

const invalidWord = "Impossible de lire ce document Word. Choisissez un fichier DOCX valide et sans mot de passe.";
const expectedType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml";

export const wordFrameHtml = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src data: blob:; font-src data: blob:; base-uri 'none'; form-action 'none'">
<title>Aperçu Word</title>
<style>
body { margin: 0; background: #e8edf5; }
#word-preview section.print-word { max-width: none; }
@media screen {
  #word-preview .print-word-wrapper { background: transparent; padding: 12px 0 0; zoom: var(--preview-scale, 1); }
  #word-preview .print-word-wrapper > section.print-word { box-shadow: 0 2px 12px #20365128; margin-bottom: 12px; }
}
@page { size: A4; margin: 0; }
@media print {
  body { background: white; }
  #word-preview section.print-word { overflow: visible; break-after: page; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  #word-preview section.print-word:last-child { break-after: auto; }
}
</style></head>
<body id="word-preview"><div id="word-content"></div></body></html>`;

function frameRenderer(frame: Document, create: Options["h"]): Options["h"] {
  function render(element: HElement | Node | string): Node {
    if (typeof element === "string") return frame.createTextNode(element);
    if ("nodeType" in element) return frame.adoptNode(element as Node);
    const { children, ...properties } = element;
    if (properties.tagName === "#comment") return frame.createComment("");
    const node = frame.adoptNode(create({
      ...properties,
      href: typeof properties.href === "string" && properties.href.startsWith("#") ? properties.href : undefined,
      src: undefined,
    }));
    for (const child of children ?? []) node.appendChild(render(child));
    return node;
  }
  return render;
}

export function fitWordPreview(frame: HTMLIFrameElement) {
  const doc = frame.contentDocument;
  if (!doc) return;
  const wrapper = doc.querySelector<HTMLElement>(".print-word-wrapper");
  if (!wrapper) return;
  const widestPage = Array.from(wrapper.querySelectorAll<HTMLElement>("section.print-word"))
    .reduce((width, section) => Math.max(width, section.offsetWidth), 1);
  wrapper.style.setProperty("--preview-scale", String(Math.min(1, Math.max(1, doc.documentElement.clientWidth - 20) / widestPage)));
}

export async function renderPrintableWord(file: File, frame: Document, signal: AbortSignal): Promise<void> {
  if (file.size > wordToPdfTool.limits.maxFileBytes) throw new Error("Le document Word dépasse 25 Mo.");
  const buffer = await file.arrayBuffer();
  const parts = await readDocumentZip(new Uint8Array(buffer), signal, {
    invalid: invalidWord, tooLarge: "Ce document Word est trop volumineux une fois décompressé.",
  }, (name) => name === "[Content_Types].xml");
  const types = parts["[Content_Types].xml"];
  if (!types || !new TextDecoder().decode(types).includes(expectedType)) throw new Error(invalidWord);
  const target = frame.getElementById("word-content");
  if (!target) throw new Error("Impossible d’afficher l’aperçu du document.");

  const { defaultOptions, renderAsync } = await import("docx-preview");
  signal.throwIfAborted();
  try {
    await renderAsync(buffer, target, target, {
      className: "print-word",
      hideWrapperOnPrint: true,
      ignoreLastRenderedPageBreak: false,
      renderAltChunks: false,
      useBase64URL: true,
      h: frameRenderer(frame, defaultOptions.h),
    });
  } catch {
    target.replaceChildren();
    throw new Error(invalidWord);
  }
  signal.throwIfAborted();
  const pages = Array.from(target.querySelectorAll<HTMLElement>("section.print-word"));
  if (!pages.length) throw new Error(invalidWord);
  const dimensions = /^\d+(?:\.\d+)?(?:pt|in|mm|cm|px)$/;
  const rules = pages.map((page, index) => {
    const width = page.style.width;
    const height = page.style.minHeight || page.style.height;
    if (!dimensions.test(width) || !dimensions.test(height)) return "";
    const name = `word-page-${index}`;
    page.style.setProperty("page", name);
    return `@page ${name} { size: ${width} ${height}; margin: 0; }`;
  });
  const style = frame.createElement("style");
  style.textContent = rules.join("\n");
  target.appendChild(style);
  await Promise.all(Array.from(target.querySelectorAll("img"), (image) => image.decode().catch(() => undefined)));
  await frame.fonts.ready;
  signal.throwIfAborted();
  frame.title = file.name.replace(/\.docx$/i, "").slice(0, 130) || "Document";
}
