"use client";

import { ocrPdfTool } from "@easytools/tool-manifest";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { extractPdfTextPages } from "../extract-pdf-text/infrastructure/extract-pdf-text";
import { downloadBlob } from "../pdf-shared/download-blob";
import { createEpubBook, epubParagraphs } from "./epub-book";

type Extraction = Awaited<ReturnType<typeof extractPdfTextPages>>;

const previewLimit = 5_000;

export function PdfToEpubWorkspace() {
  const [filename, setFilename] = useState("");
  const [title, setTitle] = useState("");
  const [result, setResult] = useState<Extraction | null>(null);
  const [selection, setSelection] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const workspace = useRef<HTMLElement>(null);
  const active = useRef<AbortController | null>(null);
  const basename = filename.replace(/\.pdf$/i, "").trim().slice(0, 130) || "Document";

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
    const source = files[0];
    const controller = new AbortController();
    active.current = controller;
    setFilename(source.name);
    setTitle(source.name.replace(/\.pdf$/i, "").trim().slice(0, 130) || "Document");
    setResult(null);
    setSelection(0);
    setError("");
    setBusy(true);
    setStatus("Lecture du PDF…");
    try {
      const { extractPdfTextPages } = await import("../extract-pdf-text/infrastructure/extract-pdf-text");
      const output = await extractPdfTextPages(source, controller.signal, (page, total) => {
        setStatus(`Analyse de la page ${page} sur ${total}…`);
      });
      controller.signal.throwIfAborted();
      setResult(output);
      const count = output.pages.length;
      setStatus(count
        ? `${count} ${count === 1 ? "page de texte récupérée" : "pages de texte récupérées"} sur ${output.totalPages}.`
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

  function download() {
    if (!result?.pages.length) return;
    try {
      setError("");
      downloadBlob(createEpubBook(title, result.pages), `${basename}.epub`);
      setStatus("Livre EPUB prêt.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Impossible de créer le livre EPUB.");
    }
  }

  const page = result?.pages[selection];
  return (
    <section className="workspace" aria-labelledby="pdf-to-epub-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="pdf-to-epub-title">Choisissez votre PDF</h2>
        <p className="workspace-intro">25 Mo et 200 pages maximum.</p>
        <div className={filename ? "reorder-file" : "drop-zone"} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault();
          void load(event.dataTransfer.files);
        }}>
          {filename ? <p className="loaded-document">{filename}</p> : <p>Déposez un PDF ici</p>}
          <label className="file-button">
            {filename ? "Changer de PDF" : "Choisir un fichier PDF"}
            <input className="sr-only" type="file" accept=".pdf,application/pdf" disabled={busy} onChange={(event) => {
              void load(event.currentTarget.files);
              event.currentTarget.value = "";
            }} />
          </label>
        </div>
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p role="status" className="status">{status}</p>
        {busy && <button className="cancel-button" type="button" onClick={() => active.current?.abort()}>Annuler</button>}
        {result && result.pages.length < result.totalPages && (
          <p className="muted">
            Pour récupérer le texte des pages scannées, utilisez d’abord <Link href={ocrPdfTool.path}>la reconnaissance de texte (OCR)</Link>.
          </p>
        )}
        {result && page && (
          <section className="pdf-epub-result" aria-labelledby="epub-preview-title">
            <h3 id="epub-preview-title">Aperçu du livre</h3>
            <div className="pdf-epub-fields">
              <label className="sign-name">
                Titre du livre
                <input value={title} maxLength={130} onChange={(event) => setTitle(event.currentTarget.value)} />
              </label>
              <label className="sign-page">
                Page du PDF
                <select value={selection} onChange={(event) => setSelection(Number(event.currentTarget.value))}>
                  {result.pages.map(({ number }, index) => <option key={number} value={index}>Page {number}</option>)}
                </select>
              </label>
            </div>
            <article className="pdf-epub-reader" aria-label={`Texte de la page ${page.number}`} tabIndex={0}>
              {epubParagraphs(page.text.slice(0, previewLimit)).map((paragraph, index) => <p key={index} dir="auto">{paragraph}</p>)}
            </article>
            {page.text.length > previewLimit && <p className="muted">L’aperçu affiche le début de la page. L’EPUB contient le texte complet récupéré.</p>}
            <div className="primary-actions merge-actions">
              <button className="merge-button" type="button" onClick={download}>Télécharger le livre EPUB</button>
            </div>
          </section>
        )}
      </div>
    </section>
  );
}
