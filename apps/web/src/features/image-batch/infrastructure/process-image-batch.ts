import { imageBatchLimits } from "@easytools/tool-manifest";

const { maxFiles, maxFileBytes, maxTotalBytes } = imageBatchLimits;

export type BatchImageError = { readonly kind: "error"; readonly message: string };

export interface BatchImageArchive<Row> {
  readonly blob: Blob | null;
  readonly results: readonly (Row | BatchImageError)[];
}

interface ProcessedImage<Row> {
  readonly blob: Blob;
  readonly name: string;
  readonly row: Row;
}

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

export async function processImageBatch<Row>(
  files: readonly File[],
  process: (file: File, signal: AbortSignal) => Promise<ProcessedImage<Row>>,
  signal: AbortSignal,
  onProgress: (completed: number) => void,
  failureMessage: string,
): Promise<BatchImageArchive<Row>> {
  signal.throwIfAborted();
  const invalid = getBatchSelectionError(files);
  if (invalid) throw new Error(invalid);
  const results: (Row | BatchImageError)[] = [];
  const entries: Record<string, Uint8Array> = {};

  for (const [index, file] of files.entries()) {
    signal.throwIfAborted();
    try {
      const { blob, name, row } = await process(file, signal);
      signal.throwIfAborted();
      const bytes = new Uint8Array(await blob.arrayBuffer());
      signal.throwIfAborted();
      entries[archiveFilename(name, index)] = bytes;
      results.push(row);
    } catch (reason) {
      signal.throwIfAborted();
      results.push({ kind: "error", message: reason instanceof Error ? reason.message : failureMessage });
    }
    onProgress(index + 1);
  }

  if (!Object.keys(entries).length) return { blob: null, results };
  const { zipSync } = await import("fflate");
  signal.throwIfAborted();
  // Store the already-compressed image bytes without running another compression pass.
  return { blob: new Blob([zipSync(entries, { level: 0 })], { type: "application/zip" }), results };
}
