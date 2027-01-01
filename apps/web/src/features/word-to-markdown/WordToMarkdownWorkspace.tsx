"use client";

import { useEffect, useRef, useState } from "react";
import { downloadBlob } from "../pdf-shared/download-blob";

export function WordToMarkdownWorkspace() {
  const [filename, setFilename] = useState("");
  const [markdown, setMarkdown] = useState("");
  const [busy, setBusy] = useState(false);
  const [warning, setWarning] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  const workspace = useRef<HTMLElement>(null);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  async function load(files: FileList | null) {
    if (active.current || !files?.length) return;
    if (files.length > 1) {
      setError("Choisissez un seul fichier DOCX.");
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    try {
      const file = files[0];
      const { convertDocxToMarkdown } = await import("./convert-docx");
      const output = await convertDocxToMarkdown(file, controller.signal);
      setMarkdown(output.markdown);
      setFilename(file.name);
      setWarning(output.hasWarnings);
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Impossible de convertir ce document.");
    } finally {
      active.current = null;
      if (workspace.current) setBusy(false);
    }
  }

  return (
    <section className="workspace" aria-labelledby="word-markdown-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="word-markdown-title">Choisissez votre document Word</h2>
        <p className="workspace-intro">DOCX · 25 Mo maximum. L’export reprend le texte alternatif des images lorsqu’il est disponible.</p>
        <div className={filename ? "reorder-file" : "drop-zone"} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault();
          void load(event.dataTransfer.files);
        }}>
          {filename ? <p className="loaded-document">{filename}</p> : <p>Déposez un fichier DOCX ici</p>}
          <label className="file-button">
            {filename ? "Changer de document" : "Choisir un fichier DOCX"}
            <input className="sr-only" type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              disabled={busy} onChange={(event) => {
                void load(event.currentTarget.files);
                event.currentTarget.value = "";
              }} />
          </label>
        </div>
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{busy ? "Conversion en cours…" : markdown ? "Votre Markdown est prêt." : ""}</p>
        {warning && <p className="muted">Vérifiez l’aperçu. Certaines mises en forme Word ont pu être simplifiées.</p>}
        {markdown && (
          <div className="source-editor latex-editor">
            <label htmlFor="word-markdown-result">Markdown généré</label>
            <textarea id="word-markdown-result" value={markdown} disabled={busy} onChange={(event) => setMarkdown(event.target.value)} />
            <div className="primary-actions merge-actions">
              <button type="button" className="merge-button" disabled={busy || !markdown.trim()} onClick={() => {
                const name = filename.replace(/\.docx$/i, "").slice(0, 130) || "document";
                downloadBlob(new Blob([markdown, "\n"], { type: "text/markdown;charset=utf-8" }), `${name}.md`);
              }}>Télécharger le Markdown</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
