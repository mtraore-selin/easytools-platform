import { cleanWordText, escapeXml, wordNamespace } from "./word-package";

const headings = Array.from({ length: 6 }, (_value, index) => {
  const id = index + 1;
  return `<w:style w:type="paragraph" w:styleId="Heading${id}"><w:name w:val="heading ${id}"/>
    <w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/>
    <w:spacing w:before="240" w:after="120"/><w:outlineLvl w:val="${index}"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="${Math.max(24, 36 - index * 3)}"/></w:rPr></w:style>`;
}).join("");
export const structuredWordStyles = `<w:styles xmlns:w="${wordNamespace}">
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="140"/></w:pPr><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="23"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/></w:pPr><w:rPr><w:b/><w:sz w:val="48"/></w:rPr></w:style>
${headings}</w:styles>`;

const inlineTags = new Set(["b", "br", "code", "em", "i", "img", "small", "span", "strong", "sub", "sup"]);
type RunStyle = { bold?: boolean; italic?: boolean; code?: boolean; script?: string };

export function wordTextRun(value: string, style: RunStyle = {}) {
  const properties = `${style.bold ? "<w:b/>" : ""}${style.italic ? "<w:i/>" : ""}
    ${style.code ? '<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/>' : ""}
    ${style.script ? `<w:vertAlign w:val="${style.script}"/>` : ""}`;
  const text = escapeXml(cleanWordText(value));
  return text ? `<w:r><w:rPr>${properties}</w:rPr><w:t xml:space="preserve">${text}</w:t></w:r>` : "";
}

export function wordParagraph(runs: string, properties = "") {
  return `<w:p>${properties ? `<w:pPr>${properties}</w:pPr>` : ""}${runs}</w:p>`;
}

export function renderWordBlocks(root: HTMLElement, drawings?: ReadonlyMap<HTMLImageElement, string>) {
  function inline(node: Node, style: RunStyle = {}): string {
    if (node.nodeType === Node.TEXT_NODE) return wordTextRun(node.textContent?.replace(/[\t\n\r ]+/g, " ") ?? "", style);
    if (!(node instanceof HTMLElement)) return "";
    const tag = node.localName;
    if (tag === "br") return "<w:r><w:br/></w:r>";
    if (node instanceof HTMLImageElement) return drawings?.get(node) ?? wordTextRun(node.alt, style);
    const inner: RunStyle = {
      bold: style.bold || tag === "b" || tag === "strong",
      italic: style.italic || tag === "i" || tag === "em",
      code: style.code || tag === "code",
      script: tag === "sub" ? "subscript" : tag === "sup" ? "superscript" : style.script,
    };
    return Array.from(node.childNodes, (child) => inline(child, inner)).join("");
  }

  function blocks(parent: HTMLElement, prefix = "", depth = 0): string {
    const output: string[] = [];
    let text = prefix;
    const flush = () => {
      if (text) output.push(wordParagraph(text, depth ? `<w:ind w:left="${depth * 240}"/>` : ""));
      text = "";
    };
    for (const child of parent.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        if (text || child.textContent?.trim()) text += inline(child);
        continue;
      }
      if (!(child instanceof HTMLElement)) continue;
      const tag = child.localName;
      if (inlineTags.has(tag)) {
        text += inline(child);
        continue;
      }
      if (tag === "p" && text === prefix && prefix) {
        text += inline(child);
        flush();
        continue;
      }
      flush();
      if (/^h[1-6]$/.test(tag)) {
        output.push(wordParagraph(inline(child), `<w:pStyle w:val="Heading${tag[1]}"/>`));
      } else if (tag === "ol" || tag === "ul") {
        const items = Array.from(child.children).filter((item): item is HTMLElement => item instanceof HTMLElement && item.localName === "li");
        const start = child instanceof HTMLOListElement ? child.start : 1;
        for (const [index, item] of items.entries()) {
          output.push(blocks(item, wordTextRun(tag === "ol" ? `${index + start}. ` : "• "), Math.min(7, depth + 1)));
        }
      } else if (child instanceof HTMLTableElement) {
        output.push(table(child));
      } else if (tag === "pre") {
        output.push(wordParagraph((child.textContent ?? "").split(/\r?\n/).map((line) => wordTextRun(line, { code: true })).join("<w:r><w:br/></w:r>")));
      } else {
        output.push(blocks(child, "", depth));
      }
    }
    flush();
    return output.join("");
  }

  function table(element: HTMLTableElement) {
    const rows = Array.from(element.rows);
    if (!rows.length) return blocks(element);
    const columnCount = rows.reduce((count, row) => Math.max(count, row.cells.length), 1);
    const cellWidth = Math.floor(9360 / columnCount);
    return `<w:tbl><w:tblPr><w:tblW w:w="9360" w:type="dxa"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"]
      .map((side) => `<w:${side} w:val="single" w:sz="4" w:color="CBD5E1"/>`).join("")}</w:tblBorders></w:tblPr>
<w:tblGrid>${Array.from({ length: columnCount }, () => `<w:gridCol w:w="${cellWidth}"/>`).join("")}</w:tblGrid>
${rows.map((row) => `<w:tr>${Array.from(row.cells, (cell) => {
  const header = cell.localName === "th";
  return `<w:tc><w:tcPr><w:tcW w:w="${cellWidth}" w:type="dxa"/>${header ? '<w:shd w:val="clear" w:fill="EEF3F8"/>' : ""}</w:tcPr>
${(header ? wordParagraph(inline(cell, { bold: true })) : blocks(cell)) || "<w:p/>"}</w:tc>`;
}).join("")}</w:tr>`).join("")}</w:tbl>`;
  }

  return blocks(root);
}

export const wordA4Layout = `<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>
<w:pgMar w:top="1134" w:right="1273" w:bottom="1134" w:left="1273" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>`;
