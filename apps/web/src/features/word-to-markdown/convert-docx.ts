import { wordToPdfTool } from "@easytools/tool-manifest";
import mammoth from "mammoth";
import TurndownService from "turndown";
import { tables, strikethrough } from "turndown-plugin-gfm";
import { readDocumentZip } from "../document-print/read-document-zip";

const invalid = "Choisissez un fichier DOCX valide et sans mot de passe.";
const expectedType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml";

export async function convertDocxToMarkdown(file: File, signal: AbortSignal) {
  if (!/\.docx$/i.test(file.name)) throw new Error(invalid);
  if (file.size > wordToPdfTool.limits.maxFileBytes) throw new Error("Le document dépasse 25 Mo.");
  const buffer = await file.arrayBuffer();
  const parts = await readDocumentZip(new Uint8Array(buffer), signal, {
    invalid, tooLarge: "Le document Word est trop volumineux une fois décompressé.",
  }, (name) => name === "[Content_Types].xml");
  const types = parts["[Content_Types].xml"];
  if (!types || !new TextDecoder().decode(types).includes(expectedType)) throw new Error(invalid);
  const result = await mammoth.convertToHtml({ arrayBuffer: buffer }, {
    externalFileAccess: false,
    includeEmbeddedStyleMap: false,
    convertImage: mammoth.images.imgElement(async () => ({ src: "" })),
  });
  signal.throwIfAborted();
  const template = document.createElement("template");
  template.innerHTML = result.value;
  for (const link of template.content.querySelectorAll("a[href]")) {
    const href = link.getAttribute("href")?.trim() ?? "";
    if (!/^(?:https?:\/\/|mailto:|#)/i.test(href)) link.removeAttribute("href");
  }
  const turndown = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced", bulletListMarker: "-" });
  turndown.use([tables, strikethrough]);
  turndown.addRule("imageAlternative", {
    filter: "img",
    replacement: (_content, node) => {
      const alt = node.getAttribute("alt");
      return alt ? turndown.escape(alt) : "";
    },
  });
  const markdown = turndown.turndown(template.innerHTML).trim();
  if (!markdown) throw new Error("Aucun texte à convertir dans ce document.");
  return { markdown, hasWarnings: result.messages.length > 0 };
}
