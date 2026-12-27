import PptxGenJS from "pptxgenjs";

export async function samplePowerPoint(image?: string) {
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  const first = pptx.addSlide();
  first.background = { color: "173150" };
  first.addText("Présentation de révision", { x: 1, y: 1, w: 10, h: 1, color: "FFFFFF", fontSize: 44, bold: true });
  first.addText("Consulter la référence", {
    x: 1, y: 2.4, w: 10, h: .5, color: "FFFFFF", fontSize: 22,
    hyperlink: { url: "https://example.invalid/reference" },
  });
  const hidden = pptx.addSlide();
  hidden.hidden = true;
  hidden.addText("Diapositive masquée", { x: 1, y: 1 });
  const last = pptx.addSlide();
  last.addText("Dernière diapositive", { x: 1, y: 1, w: 10, h: 1, fontSize: 36 });
  last.addShape(pptx.ShapeType.rect, { x: 1, y: 2.5, w: 3, h: 1.5, fill: { color: "147A65" } });
  if (image) last.addImage({ data: image, x: 5, y: 2.5, w: 3, h: 2 });
  return new Uint8Array(await pptx.write({ outputType: "arraybuffer" }) as ArrayBuffer);
}
