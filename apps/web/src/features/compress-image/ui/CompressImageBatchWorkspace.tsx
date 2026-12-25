"use client";

import { useEffect, useRef, useState } from "react";
import { rasterImageAccept } from "../../image-conversion/domain/raster-format";
import { formatBytes, formatReduction } from "../../shared/format-size";
import type { ImageCompressionMode } from "../infrastructure/compress-image";
import { compressImageBatch, getBatchSelectionError, type BatchImageResult } from "../infrastructure/compress-image-batch";
import { ImageCompressionOptions } from "./ImageCompressionOptions";

interface SelectedImage {
  readonly id: number;
  readonly file: File;
}

interface BatchResult {
  readonly url: string | null;
  readonly rows: readonly BatchImageResult[];
}

export function CompressImageBatchWorkspace() {
  const [images, setImages] = useState<SelectedImage[]>([]);
  const [mode, setMode] = useState<ImageCompressionMode>("standard");
  const [result, setResult] = useState<BatchResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const sequence = useRef(0);
  const workspace = useRef<HTMLElement>(null);
  const active = useRef<AbortController | null>(null);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  useEffect(() => {
    const url = result?.url;
    if (url) return () => URL.revokeObjectURL(url);
  }, [result]);

  function invalidateExport() {
    setResult(null);
    setStatus("");
    setError("");
  }

  function addImages(files: FileList | null) {
    if (active.current || !files?.length) return;
    const added = Array.from(files);
    const invalid = getBatchSelectionError([...images.map(({ file }) => file), ...added]);
    if (invalid) {
      setError(invalid);
      return;
    }
    setImages([...images, ...added.map((file) => ({ id: sequence.current++, file }))]);
    invalidateExport();
  }

  async function compress() {
    if (active.current || !images.length) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    invalidateExport();
    setStatus("Compression en cours…");
    try {
      const { blob, results } = await compressImageBatch(images.map(({ file }) => file), mode, controller.signal, (completed) => {
        setStatus(completed < images.length ? `${completed} sur ${images.length} traitées…` : "Préparation du ZIP…");
      });
      controller.signal.throwIfAborted();
      const included = results.filter(({ kind }) => kind !== "error").length;
      setResult({ url: blob ? URL.createObjectURL(blob) : null, rows: results });
      setStatus(blob
        ? `ZIP prêt · ${included} sur ${images.length} incluses.`
        : "Aucune image incluse. Vérifiez les fichiers signalés.");
    } catch (reason) {
      if (controller.signal.aborted) {
        if (workspace.current) setStatus("Compression annulée.");
      }
      else {
        setStatus("");
        setError(reason instanceof Error ? reason.message : "Impossible de préparer le ZIP.");
      }
    } finally {
      active.current = null;
      if (workspace.current) setBusy(false);
    }
  }

  return (
    <section className="workspace" aria-labelledby="compress-image-batch-title" data-ready="false" ref={workspace}>
      <div className="workspace-card">
        <h2 id="compress-image-batch-title">Choisissez les images à compresser</h2>
        <p className="workspace-intro">JPG, PNG ou WebP fixe · 20 images · 25 Mo par fichier · 50 Mo au total.</p>
        <div className="drop-zone" onDragOver={(event) => {
          event.preventDefault();
          if (event.dataTransfer.types.includes("Files")) event.dataTransfer.dropEffect = busy ? "none" : "copy";
        }} onDrop={(event) => { event.preventDefault(); addImages(event.dataTransfer.files); }}>
          <p>Déposez vos images ici</p>
          <label className="file-button">
            {images.length ? "Ajouter des images" : "Choisir des images"}
            <input className="sr-only" type="file" accept={rasterImageAccept} multiple disabled={busy}
              onChange={(event) => { addImages(event.currentTarget.files); event.currentTarget.value = ""; }} />
          </label>
        </div>
        {images.length > 0 && (
          <>
            <div className="selection">
              <div className="selection-heading"><h3 id="image-batch-selection">Images sélectionnées</h3><span>{images.length} / 20</span></div>
              <ul className="file-list" aria-labelledby="image-batch-selection">
                {images.map(({ id, file }, index) => {
                  const row = result?.rows[index];
                  return (
                    <li className="file-item" key={id}>
                      <span className="file-details">
                        <strong title={file.name}>{file.name}</strong>
                        <small>
                          {formatBytes(file.size)}
                          {row?.kind === "compressed" && ` → ${formatBytes(row.size)} · ${formatReduction(file.size, row.size)} % de réduction`}
                          {row?.kind === "original" && " · Original conservé"}
                        </small>
                        {row?.kind === "error" && <small className="batch-image-error">Exclue du ZIP · {row.message}</small>}
                      </span>
                      <span className="file-actions">
                        <button className="remove-button" type="button" disabled={busy} aria-label={`Retirer ${file.name}`}
                          onClick={() => { setImages(images.filter((image) => image.id !== id)); invalidateExport(); }}>×</button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
            <ImageCompressionOptions mode={mode} disabled={busy}
              onChange={(next) => { setMode(next); invalidateExport(); }} />
          </>
        )}
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        <div className="primary-actions merge-actions batch-image-actions">
          {result?.url ? (
            <a className="download-button" href={result.url} download="images-compressees.zip">Télécharger le ZIP</a>
          ) : (
            <button type="button" className="merge-button" disabled={!images.length || busy} onClick={() => void compress()}>
              {busy ? "Compression en cours…" : "Compresser les images"}
            </button>
          )}
          {busy && <button className="cancel-button" type="button" onClick={() => active.current?.abort()}>Annuler</button>}
        </div>
      </div>
    </section>
  );
}
