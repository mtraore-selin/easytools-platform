"use client";

import { ImageBatchWorkspace } from "../../image-batch/ui/ImageBatchWorkspace";
import { formatBytes, formatReduction } from "../../shared/format-size";
import { compressImageBatch } from "../infrastructure/compress-image-batch";
import { ImageCompressionOptions } from "./ImageCompressionOptions";

export function CompressImageBatchWorkspace() {
  return (
    <ImageBatchWorkspace
      title="Choisissez les images à compresser"
      action="Compresser les images"
      inProgress="Compression en cours…"
      cancelled="Compression annulée."
      archiveName="images-compressees.zip"
      initialSettings="standard"
      process={compressImageBatch}
      renderSettings={(mode, busy, update) => <ImageCompressionOptions mode={mode} disabled={busy} onChange={update} />}
      renderResult={(row, file) => row.kind === "original"
        ? " · Original conservé"
        : ` → ${formatBytes(row.size)} · ${formatReduction(file.size, row.size)} % de réduction`}
    />
  );
}
