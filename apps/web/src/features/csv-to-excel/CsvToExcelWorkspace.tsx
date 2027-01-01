"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createExcelWorkbook, excelColumn } from "../excel-shared/excel-workbook";
import { downloadBlob } from "../pdf-shared/download-blob";
import { csvSeparators, parseCsv, readCsvSource } from "./read-csv";

const previewRows = 12;
const previewColumns = 20;

export function CsvToExcelWorkspace() {
  const [file, setFile] = useState<{ name: string; source: string }>();
  const [separator, setSeparator] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const reading = useRef(false);
  const workspace = useRef<HTMLElement>(null);

  const { table, parseError } = useMemo(() => {
    if (!file) return {};
    try {
      return { table: parseCsv(file.source, separator) };
    } catch (reason) {
      return { parseError: reason instanceof Error ? reason.message : "Impossible de lire ce tableau." };
    }
  }, [file, separator]);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
  }, []);

  async function load(files: FileList | null) {
    if (reading.current || !files?.length) return;
    if (files.length > 1) {
      setError("Choisissez un seul fichier à la fois.");
      return;
    }
    reading.current = true;
    setBusy(true);
    setError("");
    try {
      const input = files[0];
      setFile({ name: input.name, source: await readCsvSource(input) });
      setSeparator("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Impossible de lire ce fichier.");
    } finally {
      reading.current = false;
      setBusy(false);
    }
  }

  function download() {
    if (!file || !table || reading.current) return;
    setError("");
    try {
      const basename = file.name.replace(/\.(?:csv|tsv)$/i, "").trim().slice(0, 130) || "tableau";
      downloadBlob(createExcelWorkbook([{ name: "Données", rows: table.rows }]), `${basename}.xlsx`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Impossible de créer le classeur Excel.");
    }
  }

  const shownColumns = table ? Math.min(table.columns, previewColumns) : 0;
  const detectedSeparator = csvSeparators.find(({ value }) => value === table?.delimiter)?.label;
  const message = error || parseError;

  return (
    <section className="workspace csv-workspace" aria-labelledby="csv-workspace-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="csv-workspace-title">Choisissez votre fichier CSV</h2>
        <p className="workspace-intro">CSV ou TSV · 2 Mo et 20 000 lignes maximum.</p>
        <div className={file ? "reorder-file" : "drop-zone"} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault();
          void load(event.dataTransfer.files);
        }}>
          {file ? <p className="loaded-document">{file.name}</p> : <p>Déposez un fichier CSV ou TSV ici</p>}
          <label className="file-button">
            {file ? "Changer de fichier" : "Choisir un fichier CSV ou TSV"}
            <input className="sr-only" type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values" disabled={busy}
              onChange={(event) => {
                void load(event.currentTarget.files);
                event.currentTarget.value = "";
              }} />
          </label>
        </div>
        {message && <p className="error-panel" role="alert">{message}</p>}
        <p className="status" role="status">
          {busy ? "Lecture du fichier…" : table && `${table.rows.length} ${table.rows.length === 1 ? "ligne" : "lignes"} · ${table.columns} ${table.columns === 1 ? "colonne" : "colonnes"}`}
        </p>
        {file && (
          <section className="excel-preview" aria-labelledby="csv-preview-title">
            <h3 id="csv-preview-title">Aperçu du classeur</h3>
            <label className="sign-page">
              Séparateur
              <select value={separator} disabled={busy} onChange={(event) => {
                setError("");
                setSeparator(event.currentTarget.value);
              }}>
                <option value="">{table && table.columns > 1 ? `Automatique · ${detectedSeparator}` : "Automatique"}</option>
                {csvSeparators.map(({ value, label }) => <option value={value} key={value}>{label}</option>)}
              </select>
            </label>
            {table && (
              <>
                <div className="excel-preview-scroll" role="region" aria-label="Cellules de la feuille" tabIndex={0}>
                  <table aria-label="Données CSV">
                    <thead><tr>{Array.from({ length: shownColumns }, (_, column) => <th key={column} scope="col">{excelColumn(column)}</th>)}</tr></thead>
                    <tbody>{table.rows.slice(0, previewRows).map((row, index) => (
                      <tr key={index}>{Array.from({ length: shownColumns }, (_, column) => <td key={column}>{row[column]}</td>)}</tr>
                    ))}</tbody>
                  </table>
                </div>
                {(table.rows.length > previewRows || table.columns > previewColumns) && (
                  <p className="muted">L’aperçu affiche jusqu’à {previewRows} lignes et {previewColumns} colonnes. Le classeur contient toutes les cellules.</p>
                )}
              </>
            )}
            <div className="primary-actions merge-actions">
              <button className="merge-button" type="button" disabled={!table || busy} onClick={download}>Télécharger le classeur Excel</button>
            </div>
          </section>
        )}
      </div>
    </section>
  );
}
