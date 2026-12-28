import MarkdownIt from "markdown-it";
import { markdownToPdfTool } from "@easytools/tool-manifest";

const markdown = new MarkdownIt({ html: false });

markdown.renderer.rules.link_open = () => "";
markdown.renderer.rules.link_close = () => "";
markdown.renderer.rules.image = (tokens, index, options, _env, renderer) => {
  const alt = renderer.renderInlineAsText(tokens[index].children ?? [], options, {});
  return `<span class="image-label">[${markdown.utils.escapeHtml(alt || "Image")}]</span>`;
};

export const markdownFrameHtml = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Document Markdown</title>
<style>
  :root { color-scheme: light; }
  body { margin: 0; color: #17233c; background: white; font: 1rem/1.6 system-ui, sans-serif; }
  main { overflow-wrap: anywhere; }
  main > :first-child { margin-top: 0; }
  h1, h2, h3, h4, h5, h6 { line-height: 1.2; break-after: avoid; }
  h1 { font-size: 2em; }
  h2 { font-size: 1.5em; border-bottom: 1px solid #d6deeb; padding-bottom: .35em; }
  pre, blockquote { margin-inline: 0; padding: .65em .9em; border-left: 3px solid #95aace; }
  code, pre, th { background: #f0f3f8; }
  pre { white-space: pre-wrap; tab-size: 4; }
  :not(pre) > code { border-radius: .2em; padding-inline: .2em; }
  table { width: 100%; border-collapse: collapse; }
  td, th { border: 1px solid #aeb8cc; padding: .3em .55em; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; }
  .image-label, .empty-preview { color: #53617b; }
  @media screen { main { padding: clamp(1rem, 5vw, 2rem); } }
  @page { size: A4; margin: 17mm; }
  @media print {
    body { font-size: 11pt; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
    p, li { orphans: 3; widows: 3; }
  }
</style></head>
<body><main id="markdown-document"></main></body></html>`;

const encoder = new TextEncoder();
const maxBytes = markdownToPdfTool.limits.maxFileBytes;
export const markdownSizeError = "Le document dépasse 512 Ko.";

export function markdownFits(source: string) {
  return source.length <= maxBytes && encoder.encode(source).length <= maxBytes;
}

export async function readMarkdown(file: File) {
  if (!/\.(?:md|markdown|txt)$/i.test(file.name)) throw new Error("Choisissez un fichier .md, .markdown ou .txt.");
  if (file.size > maxBytes) throw new Error(markdownSizeError);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    throw new Error("Impossible de lire ce fichier. Choisissez un document Markdown enregistré en UTF-8.");
  }
}

export function renderMarkdown(source: string) {
  return markdown.render(source);
}
