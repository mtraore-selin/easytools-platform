"use client";

import { useEffect, useRef, useState } from "react";
import { rasterImageAccept } from "../../image-conversion/domain/raster-format";
import { removeImageBackground } from "../infrastructure/remove-image-background";

interface Preview {
  readonly url: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
}

export function RemoveImageBackgroundWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<Preview | null>(null);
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
    setStatus("");
    setError("");
  }

  async function remove() {
    if (!file || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setResult(null);
    setError("");
    setStatus("Préparation du moteur de détourage…");
    try {
      const { blob, ...details } = await removeImageBackground(file, controller.signal, () => {
        setStatus("Détourage de l’image…");
      });
      controller.signal.throwIfAborted();
      setResult({ ...details, url: URL.createObjectURL(blob) });
      setStatus("PNG prêt à télécharger.");
    } catch (reason) {
      setStatus(controller.signal.aborted ? "Détourage annulé." : "");
      if (!controller.signal.aborted) {
        setError(reason instanceof Error ? reason.message : "Impossible de supprimer l’arrière-plan.");
      }
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  return (
    <section className="workspace" aria-labelledby="remove-image-background-title" data-ready="false" ref={workspace}>
      <div className="workspace-card">
        <h2 id="remove-image-background-title">Choisissez une image à détourer</h2>
        <p className="workspace-intro">JPG, PNG ou WebP fixe · 25 Mo et 16 millions de pixels maximum.</p>
        <div className={file ? "reorder-file" : "drop-zone"} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault();
          chooseFile(event.dataTransfer.files);
        }}>
          {file ? <p className="loaded-document">{file.name}</p> : <p>Déposez une image ici</p>}
          <label className="file-button">
            {file ? "Changer d’image" : "Choisir une image"}
            <input className="sr-only" type="file" accept={rasterImageAccept} disabled={busy}
              onChange={(event) => {
                chooseFile(event.currentTarget.files);
                event.currentTarget.value = "";
              }} />
          </label>
        </div>
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        <div className="primary-actions merge-actions">
          <button type="button" className="merge-button" disabled={!file || busy} onClick={() => void remove()}>
            Supprimer l’arrière-plan
          </button>
          {busy && <button className="cancel-button" type="button" onClick={() => active.current?.abort()}>Annuler</button>}
        </div>
        {result && (
          <section className="image-conversion-result" aria-labelledby="background-result-title">
            <h3 id="background-result-title">Aperçu sans arrière-plan</h3>
            <p className="muted">{result.width} × {result.height} px · PNG</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- The image is a local object URL. */}
            <img className="transparent-preview" src={result.url} alt="Image détourée" width={result.width} height={result.height} />
            <a className="download-button" href={result.url} download={result.name}>Télécharger le PNG transparent</a>
          </section>
        )}
      </div>
    </section>
  );
}
