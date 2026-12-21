// RIFF header, first chunk header and the longest supported dimension header.
export const webpHeaderBytes = 30;

export function readWebpDimensions(bytes: Uint8Array, fileSize: number) {
  const invalid = "Impossible de lire ce WebP. Vérifiez que le fichier est une image WebP valide.";
  if (bytes.length < 20) throw new Error(invalid);

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const fourCC = (offset: number) => String.fromCharCode(...bytes.subarray(offset, offset + 4));
  const riffEnd = view.getUint32(4, true) + 8;
  const chunkSize = view.getUint32(16, true);
  if (fourCC(0) !== "RIFF" || fourCC(8) !== "WEBP"
    || riffEnd > fileSize || 20 + chunkSize + (chunkSize % 2) > riffEnd) {
    throw new Error(invalid);
  }

  const chunk = fourCC(12);
  if (chunk === "VP8L" && chunkSize >= 5 && bytes.length >= 25 && bytes[20] === 0x2f) {
    const dimensions = view.getUint32(21, true);
    if (dimensions >>> 29) throw new Error(invalid);
    return { width: (dimensions & 0x3fff) + 1, height: ((dimensions >>> 14) & 0x3fff) + 1 };
  }

  if (chunkSize < 10 || bytes.length < webpHeaderBytes) throw new Error(invalid);
  if (chunk === "VP8X") {
    if (bytes[20] & 0x02) throw new Error("Choisissez une image WebP fixe. Les WebP animés ne sont pas pris en charge.");
    const uint24 = (offset: number) => view.getUint16(offset, true) + bytes[offset + 2] * 65536;
    return { width: uint24(24) + 1, height: uint24(27) + 1 };
  }
  if (chunk === "VP8 " && !(bytes[20] & 1)
    && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
    const width = view.getUint16(26, true) & 0x3fff;
    const height = view.getUint16(28, true) & 0x3fff;
    if (width && height) return { width, height };
  }
  throw new Error(invalid);
}
