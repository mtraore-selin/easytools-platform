import { renderMarkdown } from "../markdown-shared/printable-markdown";
import { renderWordBlocks, structuredWordStyles, wordA4Layout } from "../word-shared/structured-word";
import { packageWordDocument } from "../word-shared/word-package";

export function createMarkdownWordDocument(source: string): Blob {
  const document = new DOMParser().parseFromString(renderMarkdown(source), "text/html");
  const body = renderWordBlocks(document.body);
  if (!body) throw new Error("Aucun contenu à convertir dans ce Markdown.");
  return packageWordDocument(body + wordA4Layout, { styles: structuredWordStyles });
}
