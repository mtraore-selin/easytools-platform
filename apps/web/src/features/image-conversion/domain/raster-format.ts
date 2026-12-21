import { imageFormats } from "./image-formats";

export type RasterFormat = "jpg" | "png" | "webp";

export const rasterImageAccept = [imageFormats.jpg, imageFormats.png, imageFormats.webp]
  .map(({ accept }) => accept).join(",");

export async function identifyRasterFormat(file: File): Promise<RasterFormat> {
  const bytes = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  if (bytes[0] === 255 && bytes[1] === 216) return "jpg";
  if (bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71) return "png";
  if (bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70) return "webp";
  throw new Error("Choisissez une image JPG, PNG ou WebP valide.");
}
