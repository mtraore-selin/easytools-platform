import type { PrintableSheet } from "./read-printable-excel";

export const excelFrameHtml = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Aperçu Excel</title>
<style>
:root { font: 10pt Arial, sans-serif; color: #17233c; }
body { margin: 0; background: #e8edf5; }
section { overflow-wrap: anywhere; }
h1 { margin: 0 0 12px; font-size: 15pt; break-after: avoid; }
table { border-collapse: collapse; table-layout: fixed; width: 100%; }
td { border: .5pt solid #cad4e1; padding: 4px 6px; vertical-align: top; white-space: pre-wrap; }
tr { break-inside: avoid; }
@media screen {
  section { box-sizing: border-box; max-width: 760px; margin: 12px auto; padding: 18px; background: white; }
  body { padding: 0 10px; }
}
@media print {
  html, body { background: white; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  section + section { break-before: page; }
}
</style><style id="excel-page-style"></style></head>
<body><main id="excel-content"></main></body></html>`;

export function renderPrintableSheets(frame: Document, sheets: readonly PrintableSheet[], filename: string) {
  const target = frame.getElementById("excel-content");
  const pageStyle = frame.getElementById("excel-page-style");
  if (!target || !pageStyle) return;
  const wide = sheets.some((sheet) => sheet.widths.reduce((sum, width) => sum + width, 0) > 95);
  pageStyle.textContent = `@page { size: A4 ${wide ? "landscape" : "portrait"}; margin: 12mm; }`;
  frame.title = filename.replace(/\.xlsx$/i, "").slice(0, 130) || "Classeur";
  const content = frame.createDocumentFragment();
  for (const sheet of sheets) {
    const section = frame.createElement("section");
    const title = frame.createElement("h1");
    title.textContent = sheet.name;
    section.append(title);

    const table = frame.createElement("table");
    table.setAttribute("aria-label", sheet.name);
    const group = frame.createElement("colgroup");
    const total = sheet.widths.reduce((sum, width) => sum + width, 0);
    for (const width of sheet.widths) {
      const col = frame.createElement("col");
      col.style.width = `${100 * width / total}%`;
      group.append(col);
    }
    table.append(group);
    const rows = table.createTBody();
    for (const row of sheet.rows) {
      const line = rows.insertRow();
      for (const { text, style, columns, rows } of row) {
        const cell = line.insertCell();
        cell.textContent = text;
        if (columns && columns > 1) cell.colSpan = columns;
        if (rows && rows > 1) cell.rowSpan = rows;
        if (style?.fill) cell.style.backgroundColor = style.fill;
        if (style?.color) cell.style.color = style.color;
        if (style?.align) cell.style.textAlign = style.align;
        if (style?.bold) cell.style.fontWeight = "bold";
        if (style?.italic) cell.style.fontStyle = "italic";
      }
    }
    section.append(table);
    content.append(section);
  }
  target.replaceChildren(content);
}
