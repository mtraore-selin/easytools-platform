import { expect, it } from "vitest";
import { sampleExcel } from "../../../tests/fixtures/excel";
import { createExcelWorkbook } from "../excel-shared/excel-workbook";
import { excelFrameHtml, renderPrintableSheets } from "./printable-excel";
import { readPrintableExcel } from "./read-printable-excel";

const signal = () => new AbortController().signal;
const file = (parts?: Record<string, string>) => new File([new Uint8Array(sampleExcel(parts))], "inventaire.xlsx");

it("lit les cellules mises en forme et fusionnées, et écarte les éléments masqués", async () => {
  const book = await readPrintableExcel(file(), signal());
  expect(book.sheets.map(({ name }) => name)).toEqual(["Inventaire", "Règlements"]);
  expect(book.uncached).toBe(true);
  const [inventory, payments] = book.sheets;
  expect(inventory.widths).toEqual([12, 22, 12]);
  expect(inventory.rows.map((row) => row.map(({ text }) => text))).toEqual([
    ["Articles disponibles"], ["00127", "Poires & pommes", "12,50"], ["01/01/2024", "VRAI", "12,50\u00a0%"],
  ]);
  expect(inventory.rows[0][0]).toMatchObject({
    columns: 3, rows: 1, style: { fill: "#146559", color: "#FFFFFF", bold: true, italic: true, align: "center" },
  });
  expect(payments.rows[0].map(({ text }) => text)).toEqual(["Virement reçu", "", "#N/A", "Confirmé"]);

  const frame = new DOMParser().parseFromString(excelFrameHtml, "text/html");
  renderPrintableSheets(frame, book.sheets.slice(0, 1), "inventaire.xlsx");
  expect(frame.querySelector("td")).toMatchObject({ colSpan: 3, textContent: "Articles disponibles" });
  expect(frame.querySelector("td")?.style.backgroundColor).toBe("rgb(20, 101, 89)");
  expect(frame.querySelectorAll("table")).toHaveLength(1);
  expect(frame.body.textContent).not.toContain("Virement");
  expect(frame.getElementById("excel-page-style")?.textContent).toContain("A4 portrait");
  renderPrintableSheets(frame, [{ ...inventory, widths: [30, 40, 50] }], "inventaire.xlsx");
  expect(frame.getElementById("excel-page-style")?.textContent).toContain("A4 landscape");
});

it("ouvre le classeur créé par PDF vers Excel", async () => {
  const xlsx = createExcelWorkbook([{ name: "Page 1 - Tableau 1", rows: [["00127", "2,75"], ["École & bibliothèque", "=2+2"]] }]);
  const book = await readPrintableExcel(new File([xlsx], "extraction.xlsx"), signal());
  expect(book.sheets[0].rows.map((row) => row.map(({ text }) => text))).toEqual([["00127", "2,75"], ["École & bibliothèque", "=2+2"]]);
});

it("signale un fichier illisible et un classeur sans feuille imprimable", async () => {
  await expect(readPrintableExcel(new File(["texte"], "faux.xlsx"), signal())).rejects.toThrow("fichier XLSX valide");
  await expect(readPrintableExcel(file({ "xl/workbook.xml": "<workbook><sheets/></workbook>" }), signal()))
    .rejects.toThrow("aucune feuille visible");
});

it("refuse une feuille trop grande même lorsque seules deux cellules sont renseignées", async () => {
  await expect(readPrintableExcel(file({
    "xl/worksheets/sheet1.xml": '<worksheet><sheetData><row r="1"><c r="A1"><v>1</v></c></row><row r="9000"><c r="XFD9000"><v>2</v></c></row></sheetData></worksheet>',
  }), signal())).rejects.toThrow("30 000 cellules");
});
