"use client";

import { useEffect, useRef, useState } from "react";
import { downloadBlob } from "../../pdf-shared/download-blob";
import { MAX_PAGE_SELECTION_LENGTH } from "../../remove-pdf/domain/page-selection";
import { pdfToImages, type PageImageFormat } from "../infrastructure/pdf-to-images";

export function PdfToImagesWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<PageImageFormat>("png");
  const [pages, setPages] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const active = useRef<AbortController | null>(null);
  const workspace = useRef<HTMLElement>(null);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  function chooseFile(files: FileList | null) {
    if (active.current || !files?.length) return;
    if (files.length > 1) {
      setError("Choisissez un seul PDF à la fois.");
      return;
    }
    setFile(files[0]);
    setPages("");
    setError("");
    setStatus("");
  }

  async function convert() {
    if (!file || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    setStatus("Lecture du PDF…");
    try {
      const { blob, name, count } = await pdfToImages(file, format, pages, controller.signal, (index, total) => {
        setStatus(`Conversion : ${index} sur ${total}.`);
      });
      controller.signal.throwIfAborted();
      downloadBlob(blob, name);
      setStatus(count === 1 ? "Image téléchargée." : `${count} images téléchargées dans un fichier ZIP.`);
    } catch (reason) {
      setStatus(controller.signal.aborted ? "Conversion annulée." : "");
      if (!controller.signal.aborted) {
        setError(reason instanceof Error ? reason.message : "Impossible de convertir ce PDF.");
      }
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  return (
    <section className="workspace" aria-labelledby="pdf-to-images-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="pdf-to-images-title">Choisissez votre PDF</h2>
        <p className="workspace-intro">25 Mo et 200 pages maximum.</p>
        <div className={file ? "reorder-file" : "drop-zone"}
          onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
            event.preventDefault();
            chooseFile(event.dataTransfer.files);
          }}>
          {file ? <p className="loaded-document">{file.name}</p> : <p>Déposez un fichier ici</p>}
          <label className="file-button">
            {file ? "Changer de PDF" : "Choisir un fichier PDF"}
            <input className="sr-only" type="file" accept=".pdf,application/pdf" disabled={busy}
              onChange={(event) => {
                chooseFile(event.currentTarget.files);
                event.currentTarget.value = "";
              }} />
          </label>
        </div>
        {file && (
          <div className="pdf-image-options">
            <label className="sign-page">
              Format de sortie
              <select value={format} disabled={busy} onChange={(event) => {
                setFormat(event.currentTarget.value === "jpg" ? "jpg" : "png");
                setError("");
                setStatus("");
              }}>
                <option value="png">PNG</option>
                <option value="jpg">JPG</option>
              </select>
            </label>
            <label className="sign-name">
              Pages à convertir
              <input value={pages} placeholder="Toutes les pages" aria-describedby="pdf-to-images-page-help"
                maxLength={MAX_PAGE_SELECTION_LENGTH} disabled={busy} onChange={(event) => {
                  setPages(event.currentTarget.value);
                  setError("");
                  setStatus("");
                }} />
            </label>
            <p className="muted" id="pdf-to-images-page-help">Laissez vide pour tout convertir, ou saisissez par exemple 1, 3-5.</p>
          </div>
        )}
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        <div className="primary-actions merge-actions">
          <button type="button" className="merge-button" disabled={!file || busy} onClick={() => void convert()}>
            {busy ? "Conversion en cours…" : "Convertir et télécharger"}
          </button>
          {busy && <button className="cancel-button" type="button" onClick={() => active.current?.abort()}>Annuler</button>}
        </div>
      </div>
    </section>
  );
}
