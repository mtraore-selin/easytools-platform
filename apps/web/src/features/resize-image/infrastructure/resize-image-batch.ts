import { processImageBatch } from "../../image-batch/infrastructure/process-image-batch";
import { maxEdge } from "../../image-conversion/infrastructure/raster-image";
import type { ImageDimensions } from "../domain/resize-dimensions";
import { resizeImageToMaxEdge } from "./resize-image";

type ResizeResult = ({ readonly kind: "resized" } & ImageDimensions) | { readonly kind: "original" };

export function isValidMaxEdge(value: string) {
  return /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= maxEdge;
}

export async function resizeImageBatch(
  files: readonly File[],
  value: string,
  signal: AbortSignal,
  onProgress: (completed: number) => void,
) {
  if (!isValidMaxEdge(value)) throw new Error("Saisissez une taille maximale valide.");
  const edge = Number(value);
  return processImageBatch<ResizeResult>(files, async (file, operation) => {
    const output = await resizeImageToMaxEdge(file, edge, operation);
    return output
      ? { blob: output.blob, name: output.name, row: { kind: "resized", width: output.width, height: output.height } }
      : { blob: file, name: file.name, row: { kind: "original" } };
  }, signal, onProgress, "Impossible de redimensionner cette image.");
}
