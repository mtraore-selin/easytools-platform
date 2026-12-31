import type { PrintableSheet } from "../excel-to-pdf/read-printable-excel";

export function writeCsv(sheet: PrintableSheet, delimiter: ";" | ",") {
  const rows = sheet.rows.map((row) => row.map(({ text }) => {
    // Keep literal formulas inert when the CSV is opened in a spreadsheet.
    const formula = /^[\t\r\n]|^\s*[=+@＝＋＠－-]/.test(text)
      && !/^-\d+(?:[.,]\d+)?(?:e[+-]?\d+)?%?$/i.test(text);
    const literal = formula ? `'${text}` : text;
    return /["\r\n]/.test(literal) || literal.includes(delimiter)
      ? `"${literal.replaceAll('"', '""')}"` : literal;
  }).join(delimiter));
  return new Blob(["\uFEFF", rows.join("\r\n"), "\r\n"], { type: "text/csv;charset=utf-8" });
}
