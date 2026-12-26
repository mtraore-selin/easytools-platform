"use client";

import { imageBatchLimits } from "@easytools/tool-manifest";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { rasterImageAccept } from "../../image-conversion/domain/raster-format";
import { formatBytes } from "../../shared/format-size";
import { getBatchSelectionError, type BatchImageArchive, type BatchImageError } from "../infrastructure/process-image-batch";

interface SelectedImage {
  readonly id: number;
  readonly file: File;
}

interface BatchResult<Row> {
  readonly url: string | null;
  readonly rows: readonly (Row | BatchImageError)[];
}

function isBatchError(row: { readonly kind: string }): row is BatchImageError {
  return row.kind === "error";
}

interface ImageBatchWorkspaceProps<Settings, Row> {
  readonly title: string;
  readonly action: string;
  readonly inProgress: string;
  readonly cancelled: string;
  readonly archiveName: string;
  readonly initialSettings: Settings;
  readonly validSettings?: (settings: Settings) => boolean;
  readonly renderSettings: (settings: Settings, busy: boolean, update: (settings: Settings) => void) => ReactNode;
  readonly process: (
    files: readonly File[], settings: Settings, signal: AbortSignal, onProgress: (completed: number) => void,
  ) => Promise<BatchImageArchive<Row>>;
  readonly renderResult: (row: Row, file: File) => ReactNode;
}

export function ImageBatchWorkspace<Settings, Row extends { readonly kind: string }>({
  title, action, inProgress, cancelled, archiveName, initialSettings, validSettings, renderSettings, process, renderResult,
}: ImageBatchWorkspaceProps<Settings, Row>) {
  const titleId = useId();
  const selectionId = useId();
  const [images, setImages] = useState<SelectedImage[]>([]);
  const [settings, setSettings] = useState(initialSettings);
  const [result, setResult] = useState<BatchResult<Row> | null>(null);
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

  const canProcess = images.length > 0 && (validSettings?.(settings) ?? true);

  async function prepareArchive() {
    if (active.current || !canProcess) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    invalidateExport();
    setStatus(inProgress);
    try {
      const { blob, results } = await process(images.map(({ file }) => file), settings, controller.signal, (completed) => {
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
        if (workspace.current) setStatus(cancelled);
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
    <section className="workspace" aria-labelledby={titleId} data-ready="false" ref={workspace}>
      <div className="workspace-card">
        <h2 id={titleId}>{title}</h2>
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
              <div className="selection-heading"><h3 id={selectionId}>Images sélectionnées</h3><span>{images.length} / {imageBatchLimits.maxFiles}</span></div>
              <ul className="file-list" aria-labelledby={selectionId}>
                {images.map(({ id, file }, index) => {
                  const row = result?.rows[index];
                  return (
                    <li className="file-item" key={id}>
                      <span className="file-details">
                        <strong title={file.name}>{file.name}</strong>
                        <small>{formatBytes(file.size)}{row && !isBatchError(row) && renderResult(row, file)}</small>
                        {row && isBatchError(row) && <small className="batch-image-error">Exclue du ZIP · {row.message}</small>}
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
            {renderSettings(settings, busy, (next) => { setSettings(next); invalidateExport(); })}
          </>
        )}
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        <div className="primary-actions merge-actions batch-image-actions">
          {result?.url ? (
            <a className="download-button" href={result.url} download={archiveName}>Télécharger le ZIP</a>
          ) : (
            <button type="button" className="merge-button" disabled={!canProcess || busy} onClick={() => void prepareArchive()}>
              {busy ? inProgress : action}
            </button>
          )}
          {busy && <button className="cancel-button" type="button" onClick={() => active.current?.abort()}>Annuler</button>}
        </div>
      </div>
    </section>
  );
}
