"use client";

import { ImageBatchWorkspace } from "../../image-batch/ui/ImageBatchWorkspace";
import { isValidMaxEdge, resizeImageBatch } from "../infrastructure/resize-image-batch";

export function ResizeImageBatchWorkspace() {
  return (
    <ImageBatchWorkspace
      title="Choisissez les images à redimensionner"
      action="Redimensionner les images"
      inProgress="Redimensionnement en cours…"
      cancelled="Redimensionnement annulé."
      archiveName="images-redimensionnees.zip"
      initialSettings="1200"
      validSettings={isValidMaxEdge}
      process={resizeImageBatch}
      renderSettings={(edge, busy, update) => (
        <fieldset className="compression-modes resize-dimensions" disabled={busy}>
          <legend>Dimensions de sortie</legend>
          <label className="sign-name">
            Taille maximale du côté le plus long (px)
            <input type="text" inputMode="numeric" pattern="[0-9]+" maxLength={4} value={edge}
              aria-invalid={edge !== "" && !isValidMaxEdge(edge)}
              aria-describedby="batch-resize-help" onChange={(event) => update(event.currentTarget.value)} />
          </label>
          <p id="batch-resize-help">De 1 à 8 192 px. Les images déjà assez petites restent intactes.</p>
        </fieldset>
      )}
      renderResult={(row) => row.kind === "original"
        ? " · Original conservé"
        : ` · ${row.width} × ${row.height} px`}
    />
  );
}
