import { processImageBatch } from "../../image-batch/infrastructure/process-image-batch";
import { compressImage, type ImageCompressionMode } from "./compress-image";

type CompressionResult = { readonly kind: "compressed"; readonly size: number } | { readonly kind: "original" };

export function compressImageBatch(
  files: readonly File[],
  mode: ImageCompressionMode,
  signal: AbortSignal,
  onProgress: (completed: number) => void,
) {
  return processImageBatch<CompressionResult>(files, async (file, operation) => {
    const output = await compressImage(file, mode, operation);
    return output
      ? { blob: output.blob, name: output.name, row: { kind: "compressed", size: output.blob.size } }
      : { blob: file, name: file.name, row: { kind: "original" } };
  }, signal, onProgress, "Impossible de compresser cette image.");
}
