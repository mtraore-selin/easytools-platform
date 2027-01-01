"use client";

import { useEffect, useRef, useState } from "react";
import type { readPrintableExcel } from "../excel-to-pdf/read-printable-excel";
import { downloadBlob } from "../pdf-shared/download-blob";
import { writeCsv } from "./write-csv";

type Workbook = Awaited<ReturnType<typeof readPrintableExcel>>;

export function ExcelToCsvWorkspace() {
  const [book, setBook] = useState<Workbook>();
  const [filename, setFilename] = useState("");
  const [selected, setSelected] = useState(0);
  const [delimiter, setDelimiter] = useState<";" | ",">(";");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  const workspace = useRef<HTMLElement>(null);
  const sheet = book?.sheets[selected];

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  async function load(files: FileList | null) {
    if (!files?.length || active.current) return;
    if (files.length !== 1 || !/\.xlsx$/i.test(files[0].name)) {
      setError("Choisissez un seul fichier XLSX.");
      return;
    }
    const file = files[0];
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    try {
      const { readPrintableExcel } = await import("../excel-to-pdf/read-printable-excel");
      const next = await readPrintableExcel(file, controller.signal, "csv");
      controller.signal.throwIfAborted();
      setBook(next);
      setFilename(file.name);
      setSelected(0);
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Impossible de lire ce classeur.");
    } finally {
      active.current = null;
      if (workspace.current) setBusy(false);
    }
  }

  return (
    <section className="workspace csv-workspace" aria-labelledby="excel-csv-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="excel-csv-title">Choisissez votre classeur Excel</h2>
        <p className="workspace-intro">XLSX · 25 Mo et 100 000 cellules maximum.</p>
        <div className={filename ? "reorder-file" : "drop-zone"} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault();
          void load(event.dataTransfer.files);
        }}>
          {filename ? <p className="loaded-document">{filename}</p> : <p>Déposez un fichier XLSX ici</p>}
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
        <p className="status" role="status">{busy ? "Lecture du classeur…" : sheet ? "La feuille sélectionnée est prête." : ""}</p>
        {book && sheet && (
          <section className="excel-preview" aria-labelledby="excel-csv-preview">
            <h3 id="excel-csv-preview">Aperçu de la feuille</h3>
            <div className="data-controls">
              <label className="sign-page">Feuille à exporter
                <select value={selected} disabled={busy} onChange={(event) => setSelected(Number(event.target.value))}>
                  {book.sheets.map(({ name }, index) => <option value={index} key={index}>{name}</option>)}
                </select>
              </label>
              <label className="sign-page">Séparateur
                <select value={delimiter} disabled={busy} onChange={(event) => setDelimiter(event.target.value === "," ? "," : ";")}>
                  <option value=";">Point-virgule (;)</option>
                  <option value=",">Virgule (,)</option>
                </select>
              </label>
            </div>
            <div className="excel-preview-scroll" role="region" aria-label="Cellules de la feuille" tabIndex={0}>
              <table aria-label={sheet.name}><tbody>
                {sheet.rows.slice(0, 12).map((row, index) => <tr key={index}>
                  {row.slice(0, 20).map((cell, column) => <td key={column}>{cell.text}</td>)}
                </tr>)}
              </tbody></table>
            </div>
            <p className="muted">L’aperçu affiche jusqu’à 12 lignes et 20 colonnes. Le CSV contient toute la feuille sélectionnée.</p>
            {book.uncached && <p className="muted">Les formules sans résultat enregistré donnent des cellules vides.</p>}
            <div className="primary-actions merge-actions">
              <button type="button" className="merge-button" disabled={busy} onClick={() =>
                downloadBlob(writeCsv(sheet, delimiter), `${sheet.name.replace(/[\\/:*?"<>|]/g, "-")}.csv`)}>Télécharger le CSV</button>
            </div>
          </section>
        )}
      </div>
    </section>
  );
}
