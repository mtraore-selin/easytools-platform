import { PDFArray, PDFDict, PDFName, type PDFDocument, type PDFObject } from "pdf-lib";

const typeKey = PDFName.of("Type");
const signatureType = PDFName.of("Sig");
const timestampType = PDFName.of("DocTimeStamp");
const byteRangeKey = PDFName.of("ByteRange");
const contentsKey = PDFName.of("Contents");

export function containsSignature(document: PDFDocument): boolean {
  const pending: PDFObject[] = document.context.enumerateIndirectObjects()
    .map(([, object]) => object);

  // Indirect objects are already in the list. Walk their direct children too.
  while (pending.length > 0) {
    const object = pending.pop();
    if (object instanceof PDFDict) {
      const type = object.lookup(typeKey);
      if (type === signatureType || type === timestampType
        || (object.has(byteRangeKey) && object.has(contentsKey))) return true;
      for (const value of object.values()) pending.push(value);
    } else if (object instanceof PDFArray) {
      for (let index = 0; index < object.size(); index++) pending.push(object.get(index));
    }
  }
  return false;
}
