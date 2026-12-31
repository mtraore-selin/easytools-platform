import { htmlToPdfTool, markdownToPdfTool, txtToPdfTool } from "@easytools/tool-manifest";
import { htmlFrameHtml, renderPrintableHtml } from "../html-to-pdf/printable-html";
import { markdownFrameHtml, renderMarkdown } from "../markdown-shared/printable-markdown";
import { textFrameHtml } from "../txt-to-pdf/printable-text";

export const sourceFormats = {
  html: {
    name: "HTML",
    editorLabel: "Code HTML",
    accept: ".html,.htm,text/html",
    extensions: /\.(?:html?)$/i,
    fileLabel: ".html ou .htm",
    maxBytes: htmlToPdfTool.limits.maxFileBytes,
    sizeLabel: "2 Mo",
    previewHint: "Le rendu utilise le CSS intégré et les images PNG, JPEG, GIF ou WebP encodées dans le fichier.",
    frame: htmlFrameHtml,
    targetId: "html-document",
    render: renderPrintableHtml,
  },
  markdown: {
    name: "Markdown",
    editorLabel: "Texte Markdown",
    accept: ".md,.markdown,.txt,text/markdown,text/plain",
    extensions: /\.(?:md|markdown|txt)$/i,
    fileLabel: ".md, .markdown ou .txt",
    maxBytes: markdownToPdfTool.limits.maxFileBytes,
    sizeLabel: "512 Ko",
    previewHint: "Les images référencées sont remplacées par leur texte alternatif.",
    frame: markdownFrameHtml,
    targetId: "markdown-document",
    render(source: string, target: HTMLElement) {
      target.innerHTML = renderMarkdown(source);
    },
  },
  txt: {
    name: "TXT",
    editorLabel: "Texte brut",
    accept: ".txt,text/plain",
    extensions: /\.txt$/i,
    fileLabel: ".txt",
    maxBytes: txtToPdfTool.limits.maxFileBytes,
    sizeLabel: "512 Ko",
    previewHint: "Les retraits et les sauts de ligne sont conservés. Les lignes longues se replient à la largeur de la page.",
    frame: textFrameHtml,
    targetId: "text-document",
    render(source: string, target: HTMLElement) {
      target.textContent = source;
    },
  },
};

type SourceFormat = typeof sourceFormats[keyof typeof sourceFormats];
const encoder = new TextEncoder();

export function sourceFits(source: string, format: SourceFormat) {
  return source.length <= format.maxBytes && encoder.encode(source).length <= format.maxBytes;
}

export async function readSourceFile(file: File, format: SourceFormat) {
  if (!format.extensions.test(file.name)) throw new Error(`Choisissez un fichier ${format.fileLabel}.`);
  if (file.size > format.maxBytes) throw new Error(`Le document dépasse ${format.sizeLabel}.`);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    throw new Error(`Impossible de lire ce fichier. Choisissez un document ${format.name} enregistré en UTF-8.`);
  }
}
