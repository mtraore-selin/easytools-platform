import { strToU8, zipSync } from "fflate";

const spreadsheet = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const packageRel = "http://schemas.openxmlformats.org/package/2006/relationships";
const mainType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml";
const worksheet = (body: string) => `<worksheet xmlns="${spreadsheet}">${body}</worksheet>`;

export function sampleExcel(overrides: Record<string, string> = {}) {
  const parts: Record<string, string> = {
    "[Content_Types].xml": `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Override PartName="/xl/workbook.xml" ContentType="${mainType}"/></Types>`,
    "_rels/.rels": `<Relationships xmlns="${packageRel}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<workbook xmlns="${spreadsheet}" xmlns:r="${rel}"><sheets>
      <sheet name="Inventaire" sheetId="1" r:id="rId1"/><sheet name="Règlements" sheetId="2" r:id="rId2"/>
      <sheet name="Archives" sheetId="3" state="hidden" r:id="rId3"/>
    </sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<Relationships xmlns="${packageRel}">
      <Relationship Id="rId1" Type="${rel}/worksheet" Target="/xl/worksheets/sheet1.xml"/>
      <Relationship Id="rId2" Type="${rel}/worksheet" Target="worksheets/sheet2.xml"/>
      <Relationship Id="rId3" Type="${rel}/worksheet" Target="worksheets/sheet3.xml"/>
      <Relationship Id="rId4" Type="${rel}/styles" Target="styles.xml"/>
      <Relationship Id="rId5" Type="${rel}/sharedStrings" Target="sharedStrings.xml"/>
    </Relationships>`,
    "xl/styles.xml": `<styleSheet xmlns="${spreadsheet}">
      <numFmts><numFmt numFmtId="164" formatCode="00000"/></numFmts>
      <fonts><font/><font><b/><i/><color rgb="FFFFFFFF"/></font></fonts>
      <fills><fill/><fill><patternFill patternType="solid"><fgColor rgb="FF146559"/></patternFill></fill></fills>
      <cellXfs><xf/><xf fontId="1" fillId="1"><alignment horizontal="center"/></xf>
        <xf numFmtId="2"/><xf numFmtId="164"/><xf numFmtId="14"/><xf numFmtId="10"/></cellXfs>
    </styleSheet>`,
    "xl/sharedStrings.xml": `<sst xmlns="${spreadsheet}"><si><r><t>Articles</t></r><r><t xml:space="preserve"> disponibles</t></r></si></sst>`,
    "xl/worksheets/sheet1.xml": worksheet(`<cols><col min="2" max="2" width="22"/><col min="4" max="4" hidden="1"/></cols>
      <sheetData>
        <row r="2"><c r="A2" s="1" t="s"><v>0</v></c></row>
        <row r="3"><c r="A3" s="3"><v>127</v></c><c r="B3" t="inlineStr"><is><t>Poires &amp; pommes</t></is></c>
          <c r="C3" s="2"><f>10+2.5</f><v>12.5</v></c><c r="D3" t="inlineStr"><is><t>Colonne masquée</t></is></c></row>
        <row r="4" hidden="1"><c r="A4" t="inlineStr"><is><t>Ligne masquée</t></is></c></row>
        <row r="5"><c r="A5" s="4"><v>45292</v></c><c r="B5" t="b"><v>1</v></c><c r="C5" s="5"><v>0.125</v></c></row>
      </sheetData><mergeCells><mergeCell ref="A2:C2"/></mergeCells>`),
    "xl/worksheets/sheet2.xml": worksheet(`<sheetData><row r="1">
      <c r="A1" t="inlineStr"><is><t>Virement reçu</t></is></c><c r="B1"><f>7+8</f></c>
      <c r="C1" t="e"><v>#N/A</v></c><c r="D1" t="str"><v>Confirmé</v></c>
    </row></sheetData>`),
    "xl/worksheets/sheet3.xml": worksheet(`<sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Archive privée</t></is></c></row></sheetData>`),
    ...overrides,
  };
  return zipSync(Object.fromEntries(Object.entries(parts).map(([name, value]) => [name, strToU8(value)])));
}
