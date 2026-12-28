"use client";

import { ocrPdfTool } from "@easytools/tool-manifest";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { extractPdfTextPages } from "../extract-pdf-text/infrastructure/extract-pdf-text";
import { downloadBlob } from "../pdf-shared/download-blob";
import { createEpubBook, createFixedEpubBook, epubParagraphs, type FixedEpubPage } from "./epub-book";

type Extraction = Awaited<ReturnType<typeof extractPdfTextPages>>;
type Mode = "fixed" | "text";
type Result = ({ mode: "text" } & Extraction) | { mode: "fixed"; pages: FixedEpubPage[] };

const previewLimit = 5_000;

function PageImage({ page }: { page: FixedEpubPage }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(page.image);
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [page]);
  // eslint-disable-next-line @next/next/no-img-element -- Local image with a managed object URL.
  return <img ref={image} className="pdf-epub-page-image" alt={`Aperçu de la page ${page.number}`} width={page.width} height={page.height} />;
}

export function PdfToEpubWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [mode, setMode] = useState<Mode>("fixed");
  const [result, setResult] = useState<Result | null>(null);
  const [selection, setSelection] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const workspace = useRef<HTMLElement>(null);
  const active = useRef<AbortController | null>(null);
  const filename = file?.name ?? "";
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
    setFile(source);
    setTitle(source.name.replace(/\.pdf$/i, "").trim().slice(0, 130) || "Document");
    await convert(source, mode);
  }

  function changeMode(next: Mode) {
    if (active.current || next === mode) return;
    setMode(next);
    if (file) void convert(file, next);
  }

  async function convert(source: File, selectedMode: Mode) {
    const controller = new AbortController();
    active.current = controller;
    setResult(null);
    setSelection(0);
    setError("");
    setBusy(true);
    setStatus("Lecture du PDF…");
    try {
      const progress = (page: number, total: number) => {
        setStatus(`Analyse de la page ${page} sur ${total}…`);
      };
      if (selectedMode === "fixed") {
        const { renderEpubPages } = await import("./render-epub-pages");
        const pages = await renderEpubPages(source, controller.signal, progress);
        controller.signal.throwIfAborted();
        setResult({ mode: "fixed", pages });
        setStatus(`${pages.length} ${pages.length === 1 ? "page prête" : "pages prêtes"} avec la mise en page d’origine.`);
        return;
      }
      const { extractPdfTextPages } = await import("../extract-pdf-text/infrastructure/extract-pdf-text");
      const output = await extractPdfTextPages(source, controller.signal, progress);
      controller.signal.throwIfAborted();
      setResult({ mode: "text", ...output });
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

  async function download() {
    if (active.current || !result?.pages.length) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setStatus("Création du livre EPUB…");
    try {
      setError("");
      const book = result.mode === "fixed" ? await createFixedEpubBook(title, result.pages) : createEpubBook(title, result.pages);
      controller.signal.throwIfAborted();
      downloadBlob(book, `${basename}.epub`);
      setStatus("Livre EPUB prêt.");
    } catch (reason) {
      if (workspace.current) {
        setStatus(controller.signal.aborted ? "Conversion annulée." : "");
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Impossible de créer le livre EPUB.");
      }
    } finally {
      active.current = null;
      if (workspace.current) setBusy(false);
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
        <fieldset className="compression-modes" disabled={busy}>
          <legend>Format de lecture</legend>
          <label>
            <input type="radio" name="epub-mode" checked={mode === "fixed"} onChange={() => changeMode("fixed")} aria-describedby="epub-mode-fixed-help" />
            <span>Conserver la mise en page</span>
          </label>
          <p id="epub-mode-fixed-help">Conserve les couleurs, graphiques et proportions. Si le PDF contient du texte sélectionnable, vous pouvez le copier dans les lecteurs compatibles.</p>
          <label>
            <input type="radio" name="epub-mode" checked={mode === "text"} onChange={() => changeMode("text")} aria-describedby="epub-mode-text-help" />
            <span>Texte adaptable</span>
          </label>
          <p id="epub-mode-text-help">Le texte sélectionnable se réorganise selon la taille de l’écran de la liseuse.</p>
        </fieldset>
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p role="status" className="status">{status}</p>
        {busy && <button className="cancel-button" type="button" onClick={() => active.current?.abort()}>Annuler</button>}
        {result?.mode === "text" && result.pages.length < result.totalPages && (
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
            {"image" in page ? <PageImage page={page} /> : <article className="pdf-epub-reader" aria-label={`Texte de la page ${page.number}`} tabIndex={0}>
              {epubParagraphs(page.text.slice(0, previewLimit)).map((paragraph, index) => <p key={index} dir="auto">{paragraph}</p>)}
            </article>}
            {"text" in page && page.text.length > previewLimit && <p className="muted">L’aperçu affiche le début de la page. L’EPUB contient le texte complet récupéré.</p>}
            <div className="primary-actions merge-actions">
              <button className="merge-button" type="button" disabled={busy} onClick={() => void download()}>Télécharger le livre EPUB</button>
            </div>
          </section>
        )}
      </div>
    </section>
  );
}
