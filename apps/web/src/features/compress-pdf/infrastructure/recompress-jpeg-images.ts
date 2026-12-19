import { JpegEmbedder, PDFName, PDFNumber, PDFRawStream, type PDFDocument } from "pdf-lib";

const maxEdge = 1600;
const maxImagePixels = 16_000_000;
const maxTotalPixels = 80_000_000;
const unsupportedKeys = ["Decode", "DecodeParms", "ImageMask", "Mask", "SMask", "SMaskInData", "Alternates"]
  .map(PDFName.of);
const widthKey = PDFName.of("Width");
const heightKey = PDFName.of("Height");

export async function recompressJpegImages(document: PDFDocument): Promise<void> {
  if (typeof OffscreenCanvas === "undefined" || typeof createImageBitmap !== "function") {
    throw new Error("La compression forte n’est pas disponible dans ce navigateur. Choisissez le mode standard.");
  }

  let remainingPixels = maxTotalPixels;
  for (const [ref, stream] of document.context.enumerateIndirectObjects()) {
    if (!(stream instanceof PDFRawStream)) continue;
    const dict = stream.dict;
    if (dict.lookup(PDFName.of("Subtype")) !== PDFName.of("Image")
      || dict.lookup(PDFName.of("Filter")) !== PDFName.of("DCTDecode")
      || dict.lookup(PDFName.of("ColorSpace")) !== PDFName.of("DeviceRGB")
      || unsupportedKeys.some((key) => dict.has(key))) continue;

    try {
      const source = new Uint8Array(stream.getContents());
      const jpeg = await JpegEmbedder.for(source);
      const { width, height } = jpeg;
      const pixels = width * height;
      if (jpeg.colorSpace !== "DeviceRGB" || jpeg.bitsPerComponent !== 8
        || !width || !height || pixels > maxImagePixels || pixels > remainingPixels
        || dict.lookup(widthKey, PDFNumber).asNumber() !== width
        || dict.lookup(heightKey, PDFNumber).asNumber() !== height
        || dict.lookup(PDFName.of("BitsPerComponent"), PDFNumber).asNumber() !== 8) continue;

      remainingPixels -= pixels;
      const scale = Math.min(1, maxEdge / Math.max(width, height));
      const outputWidth = Math.max(1, Math.round(width * scale));
      const outputHeight = Math.max(1, Math.round(height * scale));
      const bitmap = await createImageBitmap(new Blob([source], { type: "image/jpeg" }), { imageOrientation: "none" });
      try {
        if (bitmap.width !== width || bitmap.height !== height) continue;
        const canvas = new OffscreenCanvas(outputWidth, outputHeight);
        const context = canvas.getContext("2d", { alpha: false });
        if (!context) continue;
        context.imageSmoothingQuality = "high";
        context.drawImage(bitmap, 0, 0, outputWidth, outputHeight);
        const encoded = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.65 });
        if (encoded.type !== "image/jpeg" || encoded.size >= source.byteLength) continue;
        const contents = new Uint8Array(await encoded.arrayBuffer());
        const replacement = await JpegEmbedder.for(contents);
        if (replacement.colorSpace !== "DeviceRGB") continue;
        // Keep the original reference so page instructions and shared resources still resolve.
        const updated = dict.clone();
        updated.set(widthKey, PDFNumber.of(outputWidth));
        updated.set(heightKey, PDFNumber.of(outputHeight));
        document.context.assign(ref, PDFRawStream.of(updated, contents));
      } finally {
        bitmap.close();
      }
    } catch {
      // Some image streams cannot be decoded by the browser. Keep those as-is.
    }
  }
}
