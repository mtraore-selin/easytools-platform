"use client";

import { useEffect, useRef, useState } from "react";
import { rasterImageAccept } from "../../image-conversion/domain/raster-format";
import { getResizeDimensions, type ImageDimensions } from "../domain/resize-dimensions";
import { inspectResizeImage, resizeImage, type ResizeImageSource } from "../infrastructure/resize-image";

interface Result extends ImageDimensions {
  readonly url: string;
  readonly name: string;
}

export function ResizeImageWorkspace() {
  const [source, setSource] = useState<ResizeImageSource | null>(null);
  const [edit, setEdit] = useState<{ axis: keyof ImageDimensions; value: string }>({ axis: "width", value: "" });
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const workspace = useRef<HTMLElement>(null);
  const active = useRef<AbortController | null>(null);
  const dimensions = source && getResizeDimensions(source, edit.axis, edit.value);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  useEffect(() => {
    if (result) return () => URL.revokeObjectURL(result.url);
  }, [result]);

  async function run(operation: (signal: AbortSignal) => Promise<void>, progress: string) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    setResult(null);
    setStatus(progress);
    try {
      await operation(controller.signal);
    } catch (reason) {
      setStatus(controller.signal.aborted ? "Opération annulée." : "");
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Impossible de traiter cette image.");
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  function chooseFile(files: FileList | null) {
    if (active.current || !files?.length) return;
    if (files.length > 1) {
      setError("Choisissez une seule image à la fois.");
      return;
    }
    const file = files[0];
    setSource(null);
    void run(async (signal) => {
      const image = await inspectResizeImage(file, signal);
      signal.throwIfAborted();
      setSource(image);
      setEdit({ axis: "width", value: String(image.width) });
      setStatus("");
    }, "Lecture de l’image…");
  }

  function updateDimension(axis: keyof ImageDimensions, value: string) {
    setEdit({ axis, value });
    setResult(null);
    setStatus("");
    setError("");
  }

  function exportImage() {
    if (!source || !dimensions) return;
    void run(async (signal) => {
      const { blob, ...details } = await resizeImage(source, dimensions, signal);
      signal.throwIfAborted();
      setResult({ ...details, url: URL.createObjectURL(blob) });
      setStatus("Image redimensionnée, prête à télécharger.");
    }, "Redimensionnement en cours…");
  }

  return (
    <section className="workspace" aria-labelledby="resize-image-title" data-ready="false" ref={workspace}>
      <div className="workspace-card">
        <h2 id="resize-image-title">Choisissez une image à redimensionner</h2>
        <p className="workspace-intro">JPG, PNG ou WebP fixe · 25 Mo et 16 millions de pixels maximum.</p>
        <div className={source ? "reorder-file" : "drop-zone"} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault();
          chooseFile(event.dataTransfer.files);
        }}>
          {source ? <p className="loaded-document">{source.file.name} · {source.width} × {source.height} px</p> : <p>Déposez une image ici</p>}
          <label className="file-button">
            {source ? "Changer d’image" : "Choisir une image"}
            <input className="sr-only" type="file" accept={rasterImageAccept} disabled={busy}
              onChange={(event) => {
                chooseFile(event.currentTarget.files);
                event.currentTarget.value = "";
              }} />
          </label>
        </div>
        {source && (
          <fieldset className="compression-modes resize-dimensions" disabled={busy} aria-describedby="resize-image-help">
            <legend>Dimensions de sortie</legend>
            <p id="resize-image-help">Modifiez une dimension. L’autre s’ajuste pour garder les proportions.</p>
            <div className="resize-fields">
              {([["width", "Largeur"], ["height", "Hauteur"]] as const).map(([axis, label]) => (
                <label key={axis} className="sign-name">
                  {label} (px)
                  <input type="text" inputMode="numeric" pattern="[0-9]+" maxLength={8}
                    value={edit.axis === axis ? edit.value : dimensions?.[axis] ?? ""}
                    onChange={(event) => updateDimension(axis, event.currentTarget.value)} />
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        <div className="primary-actions merge-actions">
          <button type="button" className="merge-button"
            disabled={busy || !dimensions || (dimensions.width === source?.width && dimensions.height === source.height)}
            onClick={exportImage}>Redimensionner l’image</button>
          {busy && <button className="cancel-button" type="button" onClick={() => active.current?.abort()}>Annuler</button>}
        </div>
        {result && (
          <section className="image-conversion-result" aria-labelledby="resize-image-result-title">
            <h3 id="resize-image-result-title">Aperçu de l’image redimensionnée</h3>
            <p className="muted">{result.width} × {result.height} px</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- The image is a local object URL. */}
            <img src={result.url} alt="Image redimensionnée" width={result.width} height={result.height} />
            <a className="download-button" href={result.url} download={result.name}>Télécharger l’image redimensionnée</a>
          </section>
        )}
      </div>
    </section>
  );
}
