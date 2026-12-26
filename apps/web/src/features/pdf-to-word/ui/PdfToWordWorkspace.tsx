"use client";

import Link from "next/link";
import { ocrPdfTool } from "@easytools/tool-manifest";
import { useEffect, useRef, useState } from "react";

import { downloadBlob } from "../../pdf-shared/download-blob";
import { convertPdfToVisualWord } from "../infrastructure/convert-pdf-to-visual-word";
import { convertPdfToWord } from "../infrastructure/convert-pdf-to-word";

type Mode = "visual" | "text";
type WordResult =
  | ({ readonly mode: "visual"; readonly previewUrl: string } & Omit<Awaited<ReturnType<typeof convertPdfToVisualWord>>, "preview">)
  | ({ readonly mode: "text" } & Awaited<ReturnType<typeof convertPdfToWord>>);

export function PdfToWordWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<Mode>("text");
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

  const visual = result?.mode === "visual" ? result : null;
  const text = result?.mode === "text" ? result : null;
  const previewUrl = visual?.previewUrl;
  useEffect(() => {
    if (previewUrl) return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function load(files: FileList | null) {
    if (active.current || !files?.length) return;
    if (files.length > 1) {
      setError("Choisissez un seul PDF à la fois.");
      return;
    }

    setFile(files[0]);
    void convert(files[0], mode);
  }

  async function convert(source: File, selectedMode: Mode) {
    const controller = new AbortController();
    active.current = controller;
    setError("");
    setResult(null);
    setBusy(true);
    setStatus("Lecture du PDF…");
    try {
      const progress = (page: number, total: number) => setStatus(`Préparation de la page ${page} sur ${total}…`);
      if (selectedMode === "visual") {
        const { preview, ...output } = await convertPdfToVisualWord(source, controller.signal, progress);
        controller.signal.throwIfAborted();
        setResult({ mode: "visual", ...output, previewUrl: URL.createObjectURL(preview) });
        setStatus(`Document Word prêt · ${output.totalPages} page${output.totalPages === 1 ? "" : "s"}.`);
      } else {
        const output = await convertPdfToWord(source, controller.signal, progress);
        controller.signal.throwIfAborted();
        setResult({ mode: "text", ...output });
        setStatus(output.blob
          ? `Texte récupéré · ${output.pagesWithText} sur ${output.totalPages} page${output.totalPages === 1 ? "" : "s"}.`
          : "Aucun texte sélectionnable trouvé dans ce PDF.");
      }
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

  function changeMode(next: Mode) {
    if (active.current || mode === next) return;
    setMode(next);
    if (file) void convert(file, next);
  }

  const docx = result?.blob;

  return (
    <section className="workspace" aria-labelledby="pdf-to-word-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="pdf-to-word-title">Choisissez votre PDF</h2>
        <p className="workspace-intro">25 Mo et 200 pages maximum.</p>
        <fieldset className="compression-modes" disabled={busy}>
          <legend>Dans le document Word</legend>
          <label>
            <input type="radio" name="word-mode" checked={mode === "text"} onChange={() => changeMode("text")}
              aria-describedby="word-text-help" />
            <span>Texte modifiable et mise en forme</span>
          </label>
          <p id="word-text-help">Récupérez le texte, les tailles, les couleurs et les emphases. Les tableaux et les formules complexes peuvent différer.</p>
          <label>
            <input type="radio" name="word-mode" checked={mode === "visual"} onChange={() => changeMode("visual")}
              aria-describedby="word-visual-help" />
            <span>Pages en images</span>
          </label>
          <p id="word-visual-help">Chaque page devient une image dans Word. Le texte fait partie de l’image.</p>
        </fieldset>
        <div className={file ? "reorder-file" : "drop-zone"} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault();
          void load(event.dataTransfer.files);
        }}>
          {file ? <p className="loaded-document">{file.name}</p> : <p>Déposez un PDF ici</p>}
          <label className="file-button">
            {file ? "Changer de PDF" : "Choisir un fichier PDF"}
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
        {text && text.pagesWithText < text.totalPages && (
          <p className="muted">
            Si ces pages sont scannées, <Link href={ocrPdfTool.path}>rendez d’abord le PDF consultable avec l’OCR</Link>.
          </p>
        )}
        {visual && (
          <section aria-labelledby="visual-word-preview-title" className="image-conversion-result">
            <h3 id="visual-word-preview-title">Aperçu de la première page</h3>
            {/* eslint-disable-next-line @next/next/no-img-element -- Local object URL for the rendered PDF page. */}
            <img src={visual.previewUrl} alt="Première page du document Word" />
          </section>
        )}
        {text?.blob && (
          <section aria-labelledby="word-preview-title" className="extracted-text">
            <h3 id="word-preview-title">Aperçu du texte</h3>
            <textarea aria-labelledby="word-preview-title" rows={10} readOnly value={text.preview} />
            {text.previewTruncated && <p className="muted">L’aperçu affiche le début du document. Le fichier Word contient tout le texte récupéré.</p>}
          </section>
        )}
        {docx && file && (
          <div className="primary-actions merge-actions">
            <button className="merge-button" type="button" onClick={() => {
              const basename = file.name.replace(/\.pdf$/i, "").slice(0, 130) || "document";
              downloadBlob(docx, `${basename}.docx`);
            }}>Télécharger le document Word</button>
          </div>
        )}
      </div>
    </section>
  );
}
