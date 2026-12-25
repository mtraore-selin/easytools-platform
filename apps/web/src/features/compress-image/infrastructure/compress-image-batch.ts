import { compressImageBatchTool } from "@easytools/tool-manifest";
import { compressImage, type ImageCompressionMode } from "./compress-image";

const { maxFiles, maxFileBytes, maxTotalBytes } = compressImageBatchTool.limits;

export type BatchImageResult = { readonly kind: "compressed"; readonly size: number }
  | { readonly kind: "original" }
  | { readonly kind: "error"; readonly message: string };

export function getBatchSelectionError(files: readonly File[]) {
  if (!files.length) return "Ajoutez au moins une image.";
  if (files.length > maxFiles) return "Vous pouvez ajouter jusqu’à 20 images.";
  const oversized = files.find((file) => file.size > maxFileBytes);
  if (oversized) return `« ${oversized.name} » dépasse 25 Mo.`;
  if (files.reduce((total, file) => total + file.size, 0) > maxTotalBytes) return "La sélection dépasse 50 Mo au total.";
}

function archiveFilename(name: string, index: number) {
  const safeName = name.replace(/[<>:"/\\|?*]/g, "_").replace(/\p{Cc}/gu, "_").trim().replace(/\.+$/, "");
  return `${String(index + 1).padStart(2, "0")}-${safeName || "image"}`;
}

export async function compressImageBatch(
  files: readonly File[],
  mode: ImageCompressionMode,
  signal: AbortSignal,
  onProgress: (completed: number) => void,
): Promise<{ readonly blob: Blob | null; readonly results: readonly BatchImageResult[] }> {
  signal.throwIfAborted();
  const invalid = getBatchSelectionError(files);
  if (invalid) throw new Error(invalid);
  const results: BatchImageResult[] = [];
  const entries: Record<string, Uint8Array> = {};

  for (const [index, file] of files.entries()) {
    signal.throwIfAborted();
    try {
      const output = await compressImage(file, mode, signal);
      signal.throwIfAborted();
      const bytes = new Uint8Array(await (output?.blob ?? file).arrayBuffer());
      signal.throwIfAborted();
      entries[archiveFilename(output?.name ?? file.name, index)] = bytes;
      results.push(output ? { kind: "compressed", size: output.blob.size } : { kind: "original" });
    } catch (reason) {
      signal.throwIfAborted();
      results.push({ kind: "error", message: reason instanceof Error ? reason.message : "Impossible de compresser cette image." });
    }
    onProgress(index + 1);
  }

  if (!Object.keys(entries).length) return { blob: null, results };
  const { zipSync } = await import("fflate");
  signal.throwIfAborted();
  // Store the already-compressed image bytes without running another compression pass.
  return { blob: new Blob([zipSync(entries, { level: 0 })], { type: "application/zip" }), results };
}
