const signature = [137, 80, 78, 71, 13, 10, 26, 10];

export function readPngDimensions(bytes: Uint8Array): { width: number; height: number } {
  if (bytes.length >= 33 && signature.every((byte, index) => bytes[index] === byte)) {
    const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (data.getUint32(8) === 13 && data.getUint32(12) === 0x49484452) {
      const width = data.getUint32(16);
      const height = data.getUint32(20);
      if (width > 0 && height > 0) return { width, height };
    }
  }
  throw new Error("Impossible de lire ce PNG. Choisissez une image PNG valide.");
}
