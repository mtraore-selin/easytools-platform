"use client";

import { useDeferredValue, useEffect, useRef, useState } from "react";
import { markdownFits, markdownFrameHtml, markdownSizeError, readMarkdown, renderMarkdown } from "./printable-markdown";

export function MarkdownToPdfWorkspace() {
  const [filename, setFilename] = useState("");
  const [source, setSource] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [frameReady, setFrameReady] = useState(false);
  const importing = useRef(false);
  const preview = useRef<HTMLIFrameElement>(null);
  const deferredSource = useDeferredValue(source);
  const ready = frameReady && !!source.trim() && source === deferredSource && !busy;

  useEffect(() => {
    const target = preview.current?.contentDocument?.getElementById("markdown-document");
    if (target) {
      target.ownerDocument.title = filename.replace(/\.[^.]+$/, "") || "Document Markdown";
      target.innerHTML = deferredSource.trim()
        ? renderMarkdown(deferredSource)
        : '<p class="empty-preview">Votre document apparaîtra ici.</p>';
    }
  }, [deferredSource, filename, frameReady]);

  async function load(files: FileList | null) {
    if (importing.current || !files?.length) return;
    if (files.length !== 1) {
      setError("Choisissez un seul fichier à la fois.");
      return;
    }
    importing.current = true;
    setBusy(true);
    setError("");
    try {
      const file = files[0];
      setSource(await readMarkdown(file));
      setFilename(file.name);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Impossible de lire ce fichier.");
    } finally {
      setBusy(false);
      importing.current = false;
    }
  }

  return (
    <section className="workspace markdown-workspace" aria-labelledby="markdown-workspace-title" data-ready={frameReady}>
      <div className="workspace-card">
        <h2 id="markdown-workspace-title">Préparez votre document</h2>
        <div className="markdown-layout">
          <div className="markdown-editor">
            <label htmlFor="markdown-source" className="markdown-label">Texte Markdown</label>
            <div className="markdown-import" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
              event.preventDefault();
              void load(event.dataTransfer.files);
            }}>
              <label className="file-button">
                Importer un fichier
                <input className="sr-only" type="file" accept=".md,.markdown,.txt,text/markdown,text/plain"
                  aria-describedby="markdown-formats" disabled={busy} onChange={(event) => {
                    void load(event.currentTarget.files);
                    event.currentTarget.value = "";
                  }} />
              </label>
              <p id="markdown-formats" className="muted">.md, .markdown ou .txt · 512 Ko maximum</p>
            </div>
            {filename && <p className="loaded-document markdown-filename" role="status">{filename}</p>}
            <textarea id="markdown-source" placeholder="Collez ou saisissez votre Markdown ici…" value={source} disabled={busy}
              onChange={(event) => {
                const next = event.target.value;
                if (!markdownFits(next)) {
                  setError(markdownSizeError);
                  return;
                }
                setError("");
                setSource(next);
              }} />
            {error && <p className="error-panel" role="alert">{error}</p>}
          </div>
          <div className="markdown-preview">
            <h3 className="markdown-label">Aperçu du PDF</h3>
            <p className="muted">Les images référencées sont remplacées par leur texte alternatif.</p>
            <iframe ref={preview} className="markdown-print-preview" title="Aperçu du Markdown"
              sandbox="allow-same-origin allow-modals" srcDoc={markdownFrameHtml}
              onLoad={(event) => {
                const doc = event.currentTarget.contentDocument;
                if (doc?.getElementById("markdown-document")) setFrameReady(true);
              }} />
          </div>
        </div>
        <div className="primary-actions merge-actions">
          <button type="button" className="merge-button" disabled={!ready} onClick={() => preview.current?.contentWindow?.print()}>
            Enregistrer en PDF
          </button>
        </div>
        <p className="muted">Dans la fenêtre d’impression, choisissez « Enregistrer au format PDF ».</p>
      </div>
    </section>
  );
}
