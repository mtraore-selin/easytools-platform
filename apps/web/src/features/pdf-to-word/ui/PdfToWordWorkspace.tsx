"use client";

import Link from "next/link";
import { ocrPdfTool } from "@easytools/tool-manifest";
import { useEffect, useRef, useState } from "react";

import { downloadBlob } from "../../pdf-shared/download-blob";
import { convertPdfToWord } from "../infrastructure/convert-pdf-to-word";

type WordResult = Awaited<ReturnType<typeof convertPdfToWord>>;

export function PdfToWordWorkspace() {
  const [filename, setFilename] = useState("");
  const [result, setResult] = useState<WordResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const workspace = useRef<HTMLElement>(null);
  const active = useRef<AbortController | null>(null);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  async function load(files: FileList | null) {
    if (active.current || !files?.length) return;
    if (files.length > 1) {
      setError("Choisissez un seul PDF à la fois.");
      return;
    }

    const file = files[0];
    const controller = new AbortController();
    active.current = controller;
    setFilename(file.name);
    setError("");
    setResult(null);
    setBusy(true);
    setStatus("Lecture du PDF…");
    try {
      const output = await convertPdfToWord(file, controller.signal, (page, total) => {
        setStatus(`Analyse de la page ${page} sur ${total}…`);
      });
      controller.signal.throwIfAborted();
      setResult(output);
      setStatus(output.blob
        ? `Texte récupéré · ${output.pagesWithText} sur ${output.totalPages} page${output.totalPages === 1 ? "" : "s"}.`
        : "Aucun texte sélectionnable trouvé dans ce PDF.");
    } catch (reason) {
      if (workspace.current) {
        setStatus(controller.signal.aborted ? "Conversion annulée." : "");
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : "Impossible de convertir ce PDF.");
        }
      }
    } finally {
      active.current = null;
      if (workspace.current) setBusy(false);
    }
  }

  const docx = result?.blob;

  return (
    <section className="workspace" aria-labelledby="pdf-to-word-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="pdf-to-word-title">Choisissez votre PDF</h2>
        <p className="workspace-intro">25 Mo et 200 pages maximum.</p>
        <div className={filename ? "reorder-file" : "drop-zone"} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault();
          void load(event.dataTransfer.files);
        }}>
          {filename ? <p className="loaded-document">{filename}</p> : <p>Déposez un PDF ici</p>}
          <label className="file-button">
            {filename ? "Changer de PDF" : "Choisir un fichier PDF"}
            <input className="sr-only" type="file" accept=".pdf,application/pdf" disabled={busy}
              onChange={(event) => {
                void load(event.currentTarget.files);
                event.currentTarget.value = "";
              }} />
          </label>
        </div>
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        {busy && <button className="cancel-button" type="button" onClick={() => active.current?.abort()}>Annuler</button>}
        {result && result.pagesWithText < result.totalPages && (
          <p className="muted">
            Si ces pages sont scannées, <Link href={ocrPdfTool.path}>rendez d’abord le PDF consultable avec l’OCR</Link>.
          </p>
        )}
        {docx && result && (
          <section aria-labelledby="word-preview-title" className="extracted-text">
            <h3 id="word-preview-title">Aperçu du texte</h3>
            <textarea aria-labelledby="word-preview-title" rows={10} readOnly value={result.preview} />
            {result.previewTruncated && <p className="muted">L’aperçu affiche le début du document. Le fichier Word contient tout le texte récupéré.</p>}
            <div className="primary-actions merge-actions">
              <button className="merge-button" type="button" onClick={() => {
                const basename = filename.replace(/\.pdf$/i, "").slice(0, 130) || "document";
                downloadBlob(docx, `${basename}.docx`);
              }}>Télécharger le document Word</button>
            </div>
          </section>
        )}
      </div>
    </section>
  );
}
