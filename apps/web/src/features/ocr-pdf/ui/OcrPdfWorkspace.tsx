"use client";

import { useEffect, useRef, useState } from "react";

import { downloadBlob } from "../../pdf-shared/download-blob";
import type { OcrLanguage } from "../infrastructure/ocr-client";
import { ocrPdf } from "../infrastructure/ocr-pdf";

export function OcrPdfWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [language, setLanguage] = useState<OcrLanguage>("fra");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const workspace = useRef<HTMLElement>(null);
  const active = useRef<AbortController | null>(null);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  function chooseFile(files: FileList | null): void {
    if (active.current || !files?.length) return;
    if (files.length > 1) {
      setError("Choisissez un seul PDF à la fois.");
      return;
    }
    setFile(files[0]);
    setStatus("");
    setError("");
  }

  async function recognize(): Promise<void> {
    if (!file || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    setStatus("Lecture du PDF…");
    try {
      const { blob, recognized, alreadySearchable, total } = await ocrPdf(file, language, controller.signal, (page, count) => {
        setStatus(`Analyse de la page ${page} sur ${count}…`);
      });
      controller.signal.throwIfAborted();
      if (blob) {
        const basename = file.name.replace(/\.pdf$/i, "").slice(0, 130) || "document";
        downloadBlob(blob, `${basename}-ocr.pdf`);
        const count = recognized === 1 ? "1 page traitée" : `${recognized} pages traitées`;
        const missing = total - recognized - alreadySearchable;
        const note = missing === 0 ? "" : ` Aucun texte reconnu sur ${missing} page${missing === 1 ? "" : "s"}.`;
        setStatus(`PDF téléchargé · ${count} par OCR.${note}`);
      } else {
        setStatus(alreadySearchable === total
          ? "Ce PDF contient déjà du texte sélectionnable sur chaque page."
          : "Aucun texte reconnu sur les pages scannées.");
      }
    } catch (reason) {
      setStatus(controller.signal.aborted ? "Reconnaissance annulée." : "");
      if (!controller.signal.aborted) {
        setError(reason instanceof Error ? reason.message : "Impossible de reconnaître le texte.");
      }
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  return (
    <section className="workspace" aria-labelledby="ocr-workspace-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="ocr-workspace-title">Choisissez votre PDF</h2>
        <p className="workspace-intro">25 Mo et 200 pages maximum.</p>
        <div className={file ? "reorder-file" : "drop-zone"}
          onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
            event.preventDefault();
            chooseFile(event.dataTransfer.files);
          }}>
          {file ? <p className="loaded-document">{file.name}</p> : <p>Déposez un fichier ici</p>}
          <label className="file-button">
            {file ? "Changer de PDF" : "Choisir un fichier PDF"}
            <input className="sr-only" type="file" accept="application/pdf,.pdf" disabled={busy}
              onChange={(event) => {
                chooseFile(event.currentTarget.files);
                event.currentTarget.value = "";
              }} />
          </label>
        </div>
        {file && (
          <label className="sign-page ocr-language">
            Langue du document
            <select value={language} disabled={busy} onChange={(event) => {
              setLanguage(event.currentTarget.value as OcrLanguage);
              setStatus("");
              setError("");
            }}>
              <option value="fra">Français</option>
              <option value="eng">Anglais</option>
            </select>
          </label>
        )}
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        <div className="primary-actions">
          <button type="button" className="merge-button" disabled={!file || busy} onClick={() => void recognize()}>
            Reconnaître le texte et télécharger
          </button>
          {busy && <button className="cancel-button" type="button" onClick={() => active.current?.abort()}>Annuler</button>}
        </div>
      </div>
    </section>
  );
}
