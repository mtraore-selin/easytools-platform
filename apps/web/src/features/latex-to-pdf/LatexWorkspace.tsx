"use client";

import { latexToPdfTool } from "@easytools/tool-manifest";
import { useEffect, useRef, useState } from "react";

const example = String.raw`\documentclass{article}
\usepackage{amsmath}
\begin{document}
\section{Une première formule}
\[
  E = mc^2
\]
\end{document}`;
const maxBytes = latexToPdfTool.limits.maxFileBytes;
const encoder = new TextEncoder();

export function LatexWorkspace() {
  const [source, setSource] = useState("");
  const [filename, setFilename] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ url: string; name: string }>();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [log, setLog] = useState("");
  const active = useRef<AbortController | null>(null);
  const workspace = useRef<HTMLElement>(null);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  useEffect(() => {
    if (result) return () => URL.revokeObjectURL(result.url);
  }, [result]);

  function update(value: string) {
    setSource(value);
    setResult(undefined);
    setError("");
    setLog("");
    setStatus("");
  }

  async function load(file?: File) {
    if (!file || active.current) return;
    if (!/\.tex$/i.test(file.name) || file.size > maxBytes) {
      setError("Choisissez un fichier .tex de 512 Ko maximum.");
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    try {
      const value = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      controller.signal.throwIfAborted();
      update(value);
      setFilename(file.name);
    } catch {
      if (!controller.signal.aborted) setError("Impossible de lire ce fichier. Choisissez un document .tex en UTF-8.");
    } finally {
      active.current = null;
      if (workspace.current) setBusy(false);
    }
  }

  async function compile() {
    if (active.current || !source.trim()) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    setLog("");
    setResult(undefined);
    setStatus("Chargement de PDFLaTeX et des paquets de base…");
    try {
      const { compileLatex } = await import("./compile-latex");
      const { pdf, log: outputLog } = await compileLatex(source, controller.signal, () => setStatus("Compilation en cours…"));
      controller.signal.throwIfAborted();
      if (!pdf) {
        setStatus("");
        setLog(outputLog);
        setError("La compilation a échoué. Vérifiez le journal et les paquets utilisés.");
        return;
      }
      const basename = filename.replace(/\.tex$/i, "").trim().slice(0, 130) || "document";
      setResult({ url: URL.createObjectURL(pdf), name: `${basename}.pdf` });
      setStatus("Votre PDF est prêt.");
    } catch (reason) {
      if (!workspace.current) return;
      setStatus(controller.signal.aborted ? "Compilation annulée." : "");
      if (!controller.signal.aborted) {
        setError(reason instanceof DOMException && reason.name === "TimeoutError"
          ? "La compilation a pris trop de temps." : "Impossible de démarrer ou de terminer la compilation.");
      }
    } finally {
      active.current = null;
      if (workspace.current) setBusy(false);
    }
  }

  return (
    <section className="workspace" aria-labelledby="latex-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="latex-title">Préparez votre document LaTeX</h2>
        <p className="workspace-intro">Un fichier .tex autonome en UTF-8, avec les paquets de TeX Live Basic. 512 Ko maximum.</p>
        <div className="source-import">
          <label className="file-button">
            Importer un fichier .tex
            <input className="sr-only" type="file" accept=".tex,text/x-tex,application/x-tex" disabled={busy}
              onChange={(event) => {
                void load(event.currentTarget.files?.[0]);
                event.currentTarget.value = "";
              }} />
          </label>
          {!source && <button className="cancel-button" type="button" disabled={busy} onClick={() => update(example)}>Essayer un exemple</button>}
        </div>
        {filename && <p className="loaded-document">{filename}</p>}
        <div className="source-editor latex-editor">
          <label htmlFor="latex-source">Code LaTeX</label>
          <textarea id="latex-source" value={source} disabled={busy} onChange={(event) => {
            const value = event.currentTarget.value;
            if (value.length > maxBytes || encoder.encode(value).length > maxBytes) setError("Le document dépasse 512 Ko.");
            else update(value);
          }} />
        </div>
        {error && <p className="error-panel" role="alert">{error}</p>}
        {log && <details><summary>Journal de compilation</summary><pre className="latex-log">{log}</pre></details>}
        <p className="status" role="status">{status}</p>
        <div className="primary-actions merge-actions">
          <button className="merge-button" type="button" disabled={busy || !source.trim()} onClick={() => void compile()}>Compiler en PDF</button>
          {busy && <button type="button" className="cancel-button" onClick={() => active.current?.abort()}>Annuler</button>}
          {result && <a className="download-button" href={result.url} download={result.name}>Télécharger le PDF</a>}
        </div>
      </div>
    </section>
  );
}
