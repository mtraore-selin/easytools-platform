"use client";

import { useEffect, useRef, useState } from "react";
import { EpubSlidePreview } from "../epub-to-powerpoint/EpubSlidePreview";
import type { EpubSlide } from "../epub-to-powerpoint/epub-presentation";
import { downloadBlob } from "../pdf-shared/download-blob";
import { preparePrintableEpub } from "./printable-epub";

type PrintableBook = Awaited<ReturnType<typeof preparePrintableEpub>>;
const actions = {
  pdf: { ready: "Aperçu prêt pour l’impression.", download: "Enregistrer en PDF" },
  docx: { ready: "Document Word prêt à télécharger.", download: "Télécharger le document Word" },
  pptx: { ready: "Présentation prête à télécharger.", download: "Télécharger la présentation PowerPoint" },
};

function EpubWorkspace({ format }: { readonly format: keyof typeof actions }) {
  const [book, setBook] = useState<(PrintableBook & { readonly output?: Blob; readonly slides?: EpubSlide[] }) | null>(null);
  const [filename, setFilename] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const workspace = useRef<HTMLElement>(null);
  const chapters = useRef<HTMLDivElement>(null);
  const active = useRef<AbortController | null>(null);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  useEffect(() => {
    const target = chapters.current;
    if (!book) return;
    target?.replaceChildren(book.content);
    return () => {
      target?.replaceChildren();
      book.release();
    };
  }, [book]);

  async function load(files: FileList | null) {
    if (active.current || !files?.length) return;
    if (files.length > 1) {
      setError("Choisissez un seul fichier EPUB à la fois.");
      return;
    }
    const file = files[0];
    const controller = new AbortController();
    active.current = controller;
    setFilename(file.name);
    setBook(null);
    setError("");
    setBusy(true);
    let prepared: PrintableBook | undefined;
    try {
      prepared = await preparePrintableEpub(file, controller.signal);
      let output: Blob | undefined;
      let slides: EpubSlide[] | undefined;
      if (format === "docx") {
        const { createEpubWordDocument } = await import("../epub-to-word/epub-word-document");
        output = await createEpubWordDocument(prepared, controller.signal);
      }
      if (format === "pptx") {
        const { createEpubPresentation } = await import("../epub-to-powerpoint/epub-presentation");
        const presentation = await createEpubPresentation(prepared, controller.signal);
        output = presentation.file;
        slides = presentation.slides;
      }
      controller.signal.throwIfAborted();
      setBook({ ...prepared, output, slides });
    } catch (reason) {
      prepared?.release();
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Impossible de préparer cet EPUB.");
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <>
      <section className="workspace epub-controls" aria-labelledby="epub-title" ref={workspace} data-ready="false">
        <div className="workspace-card">
          <h2 id="epub-title">Choisissez votre EPUB</h2>
          <p className="workspace-intro">Un EPUB sans protection, à mise en page adaptable, de 25 Mo maximum.</p>
          <div className={filename ? "reorder-file" : "drop-zone"} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
            event.preventDefault();
            void load(event.dataTransfer.files);
          }}>
            {filename ? <p className="loaded-document">{filename}</p> : <p>Déposez un EPUB ici</p>}
            <label className="file-button">
              {filename ? "Changer d’EPUB" : "Choisir un fichier EPUB"}
              <input className="sr-only" type="file" accept=".epub,application/epub+zip" disabled={busy}
                onChange={(event) => {
                  void load(event.currentTarget.files);
                  event.currentTarget.value = "";
                }} />
            </label>
          </div>
          {error && <p className="error-panel" role="alert">{error}</p>}
          <p className="status" role="status">{busy ? "Préparation de l’aperçu…" : book ? actions[format].ready : ""}</p>
          {book && (
            <>
              {book.omittedImages > 0 && <p className="muted">Certaines illustrations ne sont pas disponibles dans l’aperçu.</p>}
              <div className="primary-actions merge-actions">
                <button className="merge-button" type="button" onClick={() => {
                  if (book.output) downloadBlob(book.output, `${filename.replace(/\.epub$/i, "").slice(0, 130) || "livre"}.${format}`);
                  else window.print();
                }}>{actions[format].download}</button>
              </div>
              {format === "pdf" && <p className="muted">Dans la fenêtre d’impression, choisissez « Enregistrer au format PDF ».</p>}
            </>
          )}
        </div>
      </section>
      {book?.slides ? <EpubSlidePreview slides={book.slides} language={book.language} /> : book && (
        <article className="epub-paper" aria-labelledby="epub-book-title" lang={book.language} dir="auto">
          <header>
            <h2 id="epub-book-title">{book.title}</h2>
            {book.author && <p>{book.author}</p>}
          </header>
          <div ref={chapters} />
        </article>
      )}
    </>
  );
}

export function EpubToPdfWorkspace() {
  return <EpubWorkspace format="pdf" />;
}

export function EpubToWordWorkspace() {
  return <EpubWorkspace format="docx" />;
}

export function EpubToPowerPointWorkspace() {
  return <EpubWorkspace format="pptx" />;
}
