import { cleanWordText, escapeXml } from "./word-package";

const drawingNamespace = "http://schemas.openxmlformats.org/drawingml/2006";
const wordDrawingNamespace = "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing";

export function wordImageDrawing(id: number, width: number, height: number, alt = "", drawingId = id) {
  const cx = Math.round(width * 12700);
  const cy = Math.round(height * 12700);
  return `<w:drawing>
    <wp:inline xmlns:wp="${wordDrawingNamespace}" distT="0" distB="0" distL="0" distR="0">
      <wp:extent cx="${cx}" cy="${cy}"/>
      <wp:docPr id="${drawingId}" name="Illustration ${drawingId}" descr="${escapeXml(cleanWordText(alt))}"/>
      <a:graphic xmlns:a="${drawingNamespace}/main"><a:graphicData uri="${drawingNamespace}/picture">
        <pic:pic xmlns:pic="${drawingNamespace}/picture">
          <pic:nvPicPr><pic:cNvPr id="${drawingId}" name="Illustration ${drawingId}"/><pic:cNvPicPr/></pic:nvPicPr>
          <pic:blipFill><a:blip r:embed="rId${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
          <pic:spPr>
            <a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>
            <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          </pic:spPr>
        </pic:pic>
      </a:graphicData></a:graphic>
    </wp:inline>
  </w:drawing>`;
}
