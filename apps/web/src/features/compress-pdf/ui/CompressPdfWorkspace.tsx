"use client";

import { useEffect, useRef, useState } from "react";

import { compressPdfInWorker, type CompressionMode } from "../infrastructure/WorkerPdfCompressEngine";

const numberFormat = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${numberFormat.format(bytes)} o`;
  if (bytes < 1024 * 1024) return `${numberFormat.format(bytes / 1024)} Ko`;
  return `${numberFormat.format(bytes / (1024 * 1024))} Mo`;
}

interface CompressionResult {
  readonly url: string;
  readonly size: number;
}

export function CompressPdfWorkspace({
  compress = compressPdfInWorker,
}: {
  readonly compress?: typeof compressPdfInWorker;
} = {}) {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<CompressionMode>("standard");
  const [result, setResult] = useState<CompressionResult | null>(null);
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

  function chooseFile(files: FileList | null): void {
    if (active.current || !files?.length) return;
    if (files.length > 1) {
      setError("Choisissez un seul PDF à la fois.");
      return;
    }
    setFile(files[0]);
    setResult(null);
    setError("");
    setStatus("");
  }

  function chooseMode(nextMode: CompressionMode): void {
    setMode(nextMode);
    setResult(null);
    setStatus("");
    setError("");
  }

  async function runCompression(): Promise<void> {
    if (!file || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    setResult(null);
    setStatus("Compression en cours…");

    try {
      const buffer = await compress(file, controller.signal, mode);
      controller.signal.throwIfAborted();
      if (buffer === null) {
        setStatus("Aucun gain de taille. Conservez votre PDF d’origine.");
        return;
      }
      const url = URL.createObjectURL(new Blob([buffer], { type: "application/pdf" }));
      setResult({ url, size: buffer.byteLength });
      setStatus("Compression terminée.");
    } catch (reason) {
      if (controller.signal.aborted) {
        setStatus("Compression annulée.");
      } else {
        setError(reason instanceof Error ? reason.message : "La compression a échoué.");
        setStatus("");
      }
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  const reduction = file && result ? (1 - result.size / file.size) * 100 : 0;

  return (
    <section className="workspace" aria-labelledby="workspace-title" data-ready="false" ref={workspace}>
      <div className="workspace-card">
        <h2 id="workspace-title">Choisissez votre PDF</h2>
        <p className="workspace-intro">Un fichier de 25 Mo et 200 pages maximum.</p>
        <div
          className="drop-zone"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            chooseFile(event.dataTransfer.files);
          }}
        >
          <p>Déposez un fichier ici</p>
          <label className="file-button">
            Choisir un fichier PDF
            <input
              className="sr-only"
              type="file"
              accept="application/pdf,.pdf"
              disabled={busy}
              onChange={(event) => {
                chooseFile(event.currentTarget.files);
                event.currentTarget.value = "";
              }}
            />
          </label>
        </div>
        {file && <p className="loaded-document">{file.name} · {formatBytes(file.size)}</p>}
        <fieldset className="compression-modes" disabled={busy}>
          <legend>Mode de compression</legend>
          <label>
            <input type="radio" name="compression-mode" value="standard" checked={mode === "standard"}
              onChange={() => chooseMode("standard")} aria-describedby="compression-standard-help" />
            Standard
          </label>
          <p id="compression-standard-help">Optimise la structure du PDF et conserve la qualité des images.</p>
          <label>
            <input type="radio" name="compression-mode" value="strong" checked={mode === "strong"}
              onChange={() => chooseMode("strong")} aria-describedby="compression-strong-help" />
            Compression forte
          </label>
          <p id="compression-strong-help">Réduit la qualité des images JPEG compatibles. Les petits détails peuvent être moins nets.</p>
        </fieldset>
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        <div className="primary-actions">
          <button type="button" className="merge-button" disabled={!file || busy} onClick={() => void runCompression()}>
            Compresser le PDF
          </button>
          {busy && (
            <button type="button" className="cancel-button" onClick={() => active.current?.abort()}>
              Annuler
            </button>
          )}
        </div>
        {file && result && (
          <section className="split-results" aria-labelledby="results-title">
            <h3 id="results-title">{reduction < 0.1 ? "< 0,1" : numberFormat.format(reduction)} % de réduction</h3>
            <div className="split-preview">
              <p>Avant · {formatBytes(file.size)}</p>
              <p>Après · {formatBytes(result.size)}</p>
            </div>
            <a className="download-button pdf-download-link" href={result.url} download={`${file.name.replace(/\.pdf$/i, "").slice(0, 180) || "document"}-compresse.pdf`}>
              Télécharger le PDF compressé
            </a>
          </section>
        )}
      </div>
    </section>
  );
}
