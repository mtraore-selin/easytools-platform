import { extractStyledPdf } from "../pdf-to-word/infrastructure/extract-styled-pdf";
import { detectWordTable } from "../pdf-to-word/infrastructure/word-table";
import { createExcelWorkbook, type ExcelTable } from "../excel-shared/excel-workbook";

export async function convertPdfToExcel(file: File, signal: AbortSignal, onPage: (page: number, total: number) => void) {
  const { pages, pageNumbers } = await extractStyledPdf(file, signal, onPage, "geometry");
  const tables: ExcelTable[] = [];
  for (const [index, page] of pages.entries()) {
    signal.throwIfAborted();
    let onCurrentPage = 0;
    for (let start = 0; start < page.lines.length; start++) {
      const table = detectWordTable(page.lines, start, page.width, true);
      if (!table) continue;
      onCurrentPage++;
      if (tables.length >= 500) throw new Error("Le PDF contient plus de 500 tableaux détectés.");
      tables.push({
        name: `Page ${pageNumbers[index]} - Tableau ${onCurrentPage}`,
        rows: table.rows.map(({ cells }) => cells.map((runs) => runs.map(({ text }) => text).join("").trim())),
      });
      start += table.consumedLines - 1;
    }
  }
  return {
    tables, blob: tables.length ? createExcelWorkbook(tables) : null, pagesWithText: pages.length,
  };
}
