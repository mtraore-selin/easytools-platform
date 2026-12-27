"use client";

import { useEffect, useRef, useState } from "react";
import { excelFrameHtml, renderPrintableSheets } from "./printable-excel";
import type { readPrintableExcel } from "./read-printable-excel";

type Workbook = Awaited<ReturnType<typeof readPrintableExcel>>;

export function ExcelToPdfWorkspace() {
  const [filename, setFilename] = useState("");
  const [book, setBook] = useState<Workbook | null>(null);
  const [included, setIncluded] = useState<ReadonlySet<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const workspace = useRef<HTMLElement>(null);
  const preview = useRef<HTMLIFrameElement>(null);
  const active = useRef<AbortController | null>(null);

  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    const document = preview.current?.contentDocument;
    if (document) renderPrintableSheets(document, book?.sheets.filter((_, index) => included.has(index)) ?? [], filename);
  }, [book, included, filename]);

  async function load(files: FileList | null) {
    if (active.current || !files?.length) return;
    if (files.length > 1) {
      setError("Choisissez un seul classeur à la fois.");
      return;
    }
    const source = files[0];
    const controller = new AbortController();
    active.current = controller;
    setFilename(source.name);
    setBook(null);
    setError("");
    setBusy(true);
    try {
      const { readPrintableExcel } = await import("./read-printable-excel");
      const workbook = await readPrintableExcel(source, controller.signal);
      controller.signal.throwIfAborted();
      setIncluded(new Set(workbook.sheets.map((_, index) => index)));
      setBook(workbook);
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Impossible de préparer ce classeur.");
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <>
      <section ref={workspace} data-ready="false" className="workspace epub-controls" aria-labelledby="excel-to-pdf-title">
        <div className="workspace-card">
          <h2 id="excel-to-pdf-title">Choisissez votre classeur Excel</h2>
          <p className="workspace-intro">Un fichier XLSX de 25 Mo et 30 000 cellules imprimables maximum.</p>
          <div className={filename ? "reorder-file" : "drop-zone"} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
            event.preventDefault();
            void load(event.dataTransfer.files);
          }}>
            {filename ? <p className="loaded-document">{filename}</p> : <p>Déposez un XLSX ici</p>}
            <label className="file-button">
              {filename ? "Changer de classeur" : "Choisir un fichier XLSX"}
              <input className="sr-only" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                disabled={busy} onChange={(event) => {
                  void load(event.currentTarget.files);
                  event.currentTarget.value = "";
                }} />
            </label>
          </div>
          {error && <p className="error-panel" role="alert">{error}</p>}
          <p className="status" role="status">{busy ? "Préparation de l’aperçu…" : book
            ? `${included.size} feuille${included.size === 1 ? "" : "s"} à imprimer.` : ""}</p>
          {book && (
            <>
              <fieldset className="compression-modes excel-print-sheets">
                <legend>Feuilles à inclure</legend>
                {book.sheets.map((sheet, index) => (
                  <label key={index}>
                    <input type="checkbox" checked={included.has(index)} onChange={(event) => {
                      const next = new Set(included);
                      if (event.currentTarget.checked) next.add(index);
                      else next.delete(index);
                      setIncluded(next);
                    }} />
                    <span>{sheet.name}</span>
                  </label>
                ))}
              </fieldset>
              {book.uncached && <p className="muted">Les formules affichent le résultat enregistré dans le classeur. Une cellule sans résultat enregistré reste vide.</p>}
              <div className="primary-actions merge-actions">
                <button className="merge-button" type="button" disabled={!included.size} onClick={() => preview.current?.contentWindow?.print()}>
                  Enregistrer en PDF
                </button>
              </div>
              <p className="muted">Dans la fenêtre d’impression, choisissez « Enregistrer au format PDF ».</p>
            </>
          )}
        </div>
      </section>
      <iframe ref={preview} className="word-print-preview" title="Aperçu du classeur Excel" hidden={!book || !included.size}
        sandbox="allow-same-origin allow-modals" srcDoc={excelFrameHtml}
        onLoad={() => workspace.current?.setAttribute("data-ready", "true")} />
    </>
  );
}
