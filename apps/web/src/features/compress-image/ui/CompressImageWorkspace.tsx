"use client";

import { useEffect, useRef, useState } from "react";
import { formatBytes, formatReduction } from "../../shared/format-size";
import { rasterImageAccept } from "../../image-conversion/domain/raster-format";
import { compressImage, type ImageCompressionMode } from "../infrastructure/compress-image";

const modes = [
  { id: "standard", label: "Standard", description: "Réduit le poids en préservant davantage de détails." },
  { id: "strong", label: "Forte", description: "Privilégie un fichier plus léger. Les détails peuvent être moins nets." },
] as const;

interface Result {
  readonly url: string;
  readonly name: string;
  readonly label: string;
  readonly size: number;
  readonly width: number;
  readonly height: number;
}

export function CompressImageWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<ImageCompressionMode>("standard");
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  const workspace = useRef<HTMLElement>(null);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  useEffect(() => {
    if (result) return () => URL.revokeObjectURL(result.url);
  }, [result]);

  function chooseFile(files: FileList | null) {
    if (active.current || !files?.length) return;
    if (files.length > 1) {
      setError("Choisissez une seule image à la fois.");
      return;
    }
    setFile(files[0]);
    setResult(null);
    setError("");
    setStatus("");
  }

  function chooseMode(next: ImageCompressionMode) {
    setMode(next);
    setResult(null);
    setStatus("");
    setError("");
  }

  async function compress() {
    if (!file || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setResult(null);
    setError("");
    setStatus("Compression en cours…");
    try {
      const output = await compressImage(file, mode, controller.signal);
      controller.signal.throwIfAborted();
      if (output) {
        const { blob, ...details } = output;
        setResult({ ...details, url: URL.createObjectURL(blob), size: blob.size });
        setStatus("Image compressée, prête à télécharger.");
      } else {
        setStatus("Aucun gain de taille. Conservez votre image d’origine.");
      }
    } catch (reason) {
      setStatus(controller.signal.aborted ? "Compression annulée." : "");
      if (!controller.signal.aborted) {
        setError(reason instanceof Error ? reason.message : "Impossible de compresser cette image.");
      }
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  return (
    <section className="workspace" aria-labelledby="compress-image-title" data-ready="false" ref={workspace}>
      <div className="workspace-card">
        <h2 id="compress-image-title">Choisissez une image à compresser</h2>
        <p className="workspace-intro">JPG, PNG ou WebP fixe · 25 Mo et 16 millions de pixels maximum.</p>
        <div className={file ? "reorder-file" : "drop-zone"} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault();
          chooseFile(event.dataTransfer.files);
        }}>
          {file ? <p className="loaded-document">{file.name} · {formatBytes(file.size)}</p> : <p>Déposez une image ici</p>}
          <label className="file-button">
            {file ? "Changer d’image" : "Choisir une image"}
            <input className="sr-only" type="file" accept={rasterImageAccept} disabled={busy}
              onChange={(event) => {
                chooseFile(event.currentTarget.files);
                event.currentTarget.value = "";
              }} />
          </label>
        </div>
        {file && (
          <fieldset className="compression-modes" disabled={busy}>
            <legend>Compression</legend>
            {modes.map(({ id, label, description }) => (
              <div key={id}>
                <label>
                  <input type="radio" name="image-compression" value={id} checked={mode === id}
                    onChange={() => chooseMode(id)} aria-describedby={`image-compression-${id}`} />
                  {label}
                </label>
                <p id={`image-compression-${id}`}>{description}</p>
              </div>
            ))}
          </fieldset>
        )}
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        <div className="primary-actions merge-actions">
          <button type="button" className="merge-button" disabled={!file || busy} onClick={() => void compress()}>
            {busy ? "Compression en cours…" : "Compresser l’image"}
          </button>
          {busy && <button className="cancel-button" type="button" onClick={() => active.current?.abort()}>Annuler</button>}
        </div>
        {file && result && (
          <section className="image-conversion-result" aria-labelledby="compress-image-result-title">
            <h3 id="compress-image-result-title">{formatReduction(file.size, result.size)} % de réduction</h3>
            <div className="split-preview">
              <p>Avant · {formatBytes(file.size)}</p>
              <p>Après · {formatBytes(result.size)} · {result.label}</p>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element -- The image is a local object URL. */}
            <img src={result.url} alt="Aperçu de l’image compressée" width={result.width} height={result.height} />
            <a className="download-button" href={result.url} download={result.name}>Télécharger l’image compressée</a>
          </section>
        )}
      </div>
    </section>
  );
}
