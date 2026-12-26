import { strToU8, zipSync } from "fflate";

export function sampleWord() {
  const namespaces = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  return zipSync({
    "[Content_Types].xml": strToU8(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
    </Types>`),
    "_rels/.rels": strToU8(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
    </Relationships>`),
    "word/_rels/document.xml.rels": strToU8(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://example.invalid/" TargetMode="External"/>
    </Relationships>`),
    "word/document.xml": strToU8(`<w:document ${namespaces}><w:body>
      <w:p><w:r><w:rPr><w:b/><w:color w:val="146559"/><w:sz w:val="40"/></w:rPr><w:t>Document de révision</w:t></w:r></w:p>
      <w:tbl><w:tblPr><w:tblW w:type="dxa" w:w="4000"/></w:tblPr><w:tblGrid><w:gridCol w:w="2000"/><w:gridCol w:w="2000"/></w:tblGrid>
        <w:tr><w:tc><w:p><w:r><w:t>Ion</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Conductivité</w:t></w:r></w:p></w:tc></w:tr>
      </w:tbl>
      <w:p><w:hyperlink r:id="rId1"><w:r><w:t>Référence du document</w:t></w:r></w:hyperlink></w:p>
      <w:p><w:r><w:br w:type="page"/></w:r></w:p>
      <w:p><w:r><w:t>Dernière page</w:t></w:r></w:p>
      <w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>
    </w:body></w:document>`),
  });
}
