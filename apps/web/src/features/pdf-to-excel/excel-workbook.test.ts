import { strFromU8, unzipSync } from "fflate";
import { expect, it } from "vitest";
import { createExcelWorkbook, excelColumn } from "../excel-shared/excel-workbook";

it("conserve les codes et les expressions comme texte, et exporte les montants calculables", async () => {
  const values = ["00127", "1\u202f234,50", "−3.25", "=2+2", "1,234", "0,125", "1234567890123456", "<Échap> & _x0041_"];
  const file = createExcelWorkbook([{ name: "Page 1 - Tableau 1", rows: [values] }, { name: "Page 3 - Tableau 1", rows: [["Total"]] }]);
  const parts = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const xml = strFromU8(parts["xl/worksheets/sheet1.xml"]);
  expect(xml).toContain('<c r="A1" t="inlineStr"><is><t xml:space="preserve">00127</t></is></c>');
  expect(xml).toContain('<c r="B1" t="n"><v>1234.50</v></c>');
  expect(xml).toContain('<c r="C1" t="n"><v>-3.25</v></c>');
  expect(xml).toContain('<c r="D1" t="inlineStr"><is><t xml:space="preserve">=2+2</t></is></c>');
  expect(xml).toContain('<c r="E1" t="inlineStr">');
  expect(xml).toContain('<c r="F1" t="n"><v>0.125</v></c>');
  expect(xml).toContain('<c r="G1" t="inlineStr">');
  expect(xml).toContain("&lt;Échap&gt; &amp; _x005F_x0041_");
  expect(xml).not.toContain("<f>");
  expect(file.type).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  expect(strFromU8(parts["xl/workbook.xml"])).toContain('name="Page 3 - Tableau 1" sheetId="2" r:id="rId2"');
  expect(strFromU8(parts["xl/_rels/workbook.xml.rels"])).toContain('Target="worksheets/sheet2.xml"');
  expect([0, 25, 26, 701, 702].map(excelColumn)).toEqual(["A", "Z", "AA", "ZZ", "AAA"]);
});

it("signale une cellule trop longue pour Excel", () => {
  expect(() => createExcelWorkbook([{ name: "Tableau", rows: [["a".repeat(32_768)]] }])).toThrow("longueur maximale");
});
