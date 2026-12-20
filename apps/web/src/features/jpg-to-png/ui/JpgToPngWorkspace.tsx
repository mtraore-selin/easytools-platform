"use client";

import { useEffect, useRef, useState } from "react";

import { convertJpgToPng } from "../infrastructure/convert-jpg-to-png";

interface Conversion {
  readonly url: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
}

export function JpgToPngWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<Conversion | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const workspace = useRef<HTMLElement>(null);
  const active = useRef<AbortController | null>(null);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  useEffect(() => {
    if (result) return () => URL.revokeObjectURL(result.url);
  }, [result]);

  async function convert(files: FileList | null): Promise<void> {
    if (active.current || !files?.length) return;
    if (files.length > 1) {
      setError("Choisissez une seule image à la fois.");
      return;
    }
    const source = files[0];
    const controller = new AbortController();
    active.current = controller;
    setFile(source);
    setBusy(true);
    setError("");
    setResult(null);
    setStatus("Conversion du JPG…");
    try {
      const { blob, width, height } = await convertJpgToPng(source, controller.signal);
      controller.signal.throwIfAborted();
      const basename = source.name.replace(/\.(jpg|jpeg)$/i, "").slice(0, 130) || "image";
      setResult({ url: URL.createObjectURL(blob), name: `${basename}.png`, width, height });
      setStatus("Votre PNG est prêt.");
    } catch (reason) {
      if (!controller.signal.aborted) {
        setStatus("");
        setError(reason instanceof Error ? reason.message : "Impossible de convertir ce fichier.");
      }
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  return (
    <section className="workspace" aria-labelledby="jpg-to-png-workspace-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="jpg-to-png-workspace-title">Choisissez une image JPG</h2>
        <p className="workspace-intro">25 Mo, 16 millions de pixels et 8 192 pixels par côté maximum.</p>
        <div className={file ? "reorder-file" : "drop-zone"}
          onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
            event.preventDefault();
            void convert(event.dataTransfer.files);
          }}>
          {file ? <p className="loaded-document">{file.name}</p> : <p>Déposez un JPG ici</p>}
          <label className="file-button">
            {file ? "Changer d’image" : "Choisir un fichier JPG"}
            <input className="sr-only" type="file" accept=".jpg,.jpeg,image/jpeg" disabled={busy}
              onChange={(event) => {
                void convert(event.currentTarget.files);
                event.currentTarget.value = "";
              }} />
          </label>
        </div>
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        {result && (
          <section aria-labelledby="png-result-title" className="image-conversion-result">
            <h3 id="png-result-title">Aperçu du PNG</h3>
            <p className="muted">{result.width} × {result.height} px</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- The image is a local object URL. */}
            <img src={result.url} alt="Image convertie" width={result.width} height={result.height} />
            <a className="download-button" href={result.url} download={result.name}>Télécharger le PNG</a>
          </section>
        )}
      </div>
    </section>
  );
}
