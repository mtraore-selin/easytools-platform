const startOfFrame = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

export function readJpegDimensions(bytes: Uint8Array): { width: number; height: number } {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = 2;
    while (offset + 3 < bytes.length && bytes[offset] === 0xff) {
      do { offset++; } while (bytes[offset] === 0xff);
      const marker = bytes[offset++];
      if (marker === 0xda || marker === 0xd9 || offset + 2 > bytes.length) break;
      const length = data.getUint16(offset);
      if (length < 2 || offset + length > bytes.length) break;
      if (startOfFrame.has(marker)) {
        if (length < 8) break;
        const height = data.getUint16(offset + 3);
        const width = data.getUint16(offset + 5);
        if (width > 0 && height > 0) return { width, height };
        break;
      }
      offset += length;
    }
  }
  throw new Error("Impossible de lire ce JPG. Choisissez une image JPEG valide.");
}
