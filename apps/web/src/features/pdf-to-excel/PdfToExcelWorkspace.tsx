"use client";

import { ocrPdfTool } from "@easytools/tool-manifest";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { downloadBlob } from "../pdf-shared/download-blob";
import type { convertPdfToExcel } from "./convert-pdf-to-excel";
import { excelColumn } from "../excel-shared/excel-workbook";

type ExcelResult = Awaited<ReturnType<typeof convertPdfToExcel>>;
const previewRows = 12;

export function PdfToExcelWorkspace() {
  const [filename, setFilename] = useState("");
  const [result, setResult] = useState<ExcelResult | null>(null);
  const [selection, setSelection] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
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
      setError("Choisissez un seul PDF à la fois.");
      return;
    }
    const source = files[0];
    const controller = new AbortController();
    active.current = controller;
    setFilename(source.name);
    setResult(null);
    setSelection(0);
    setError("");
    setStatus("Lecture du PDF…");
    setBusy(true);
    try {
      const { convertPdfToExcel } = await import("./convert-pdf-to-excel");
      const output = await convertPdfToExcel(source, controller.signal, (page, total) => {
        setStatus(`Analyse de la page ${page} sur ${total}…`);
      });
      controller.signal.throwIfAborted();
      setResult(output);
      const count = output.tables.length;
      setStatus(count === 1 ? "1 tableau détecté." : count > 1 ? `${count} tableaux détectés.`
        : output.pagesWithText ? "Aucun tableau à colonnes régulières détecté."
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

  const table = result?.tables[selection];
  const workbook = result?.blob;
  return (
    <section className="workspace" aria-labelledby="pdf-to-excel-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="pdf-to-excel-title">Choisissez votre PDF</h2>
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
        {result?.pagesWithText === 0 && (
          <p className="muted">Pour un scan, commencez par <Link href={ocrPdfTool.path}>reconnaître le texte avec l’OCR</Link>.</p>
        )}
        {result && table && workbook && (
          <section className="excel-preview" aria-labelledby="excel-preview-title">
            <h3 id="excel-preview-title">Aperçu du classeur</h3>
            <label className="sign-page">
              Feuille à afficher
              <select value={selection} onChange={(event) => setSelection(Number(event.currentTarget.value))}>
                {result.tables.map(({ name }, index) => <option key={name} value={index}>{name}</option>)}
              </select>
            </label>
            <div className="excel-preview-scroll" role="region" aria-label="Cellules de la feuille" tabIndex={0}>
              <table aria-label={table.name}>
                <thead><tr>{table.rows[0].map((_, index) => <th key={index} scope="col">{excelColumn(index)}</th>)}</tr></thead>
                <tbody>{table.rows.slice(0, previewRows).map((row, index) => (
                  <tr key={index}>{row.map((cell, column) => <td key={column}>{cell}</td>)}</tr>
                ))}</tbody>
              </table>
            </div>
            <p className="muted">
              {table.rows.length > previewRows && `Les ${previewRows} premières lignes sur ${table.rows.length} sont affichées. `}
              Vérifiez les colonnes. Les lignes irrégulières peuvent être ignorées lors de la détection.
            </p>
            <div className="primary-actions merge-actions">
              <button className="merge-button" type="button" onClick={() => {
                const basename = filename.replace(/\.pdf$/i, "").slice(0, 130) || "tableaux";
                downloadBlob(workbook, `${basename}.xlsx`);
              }}>Télécharger le classeur Excel</button>
            </div>
          </section>
        )}
      </div>
    </section>
  );
}
