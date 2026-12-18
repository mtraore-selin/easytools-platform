"use client";

import {
  type ChangeEvent,
  useEffect,
  useRef,
  useState,
} from "react";

import type { PdfSplitEngine, SplitPdfResult } from "../domain/PdfSplitEngine";
import { validateSplitPoint, type SplitFileValidation } from "../domain/split-pdf";
import { WorkerPdfSplitEngine } from "../infrastructure/WorkerPdfSplitEngine";

const engine = new WorkerPdfSplitEngine();
const inspectInWorker = (file: File, signal: AbortSignal) => engine.inspect(file, signal);

interface SplitPdfWorkspaceProps {
  readonly splitEngine?: PdfSplitEngine;
  readonly inspectFile?: (file: File, signal: AbortSignal) => Promise<SplitFileValidation>;
  readonly download?: (blob: Blob, name: string) => void;
}

interface SplitResults {
  readonly parts: SplitPdfResult;
  readonly names: readonly [string, string];
}

function formatBytes(bytes: number): string {
  const format = (value: number) => new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 1,
  }).format(value);
  if (bytes < 1024) return `${format(bytes)} o`;
  if (bytes < 1024 * 1024) return `${format(bytes / 1024)} Ko`;
  return `${format(bytes / 1024 / 1024)} Mo`;
}

function safeBaseName(fileName: string): string {
  const base = fileName.replace(/\.pdf$/i, "");
  return base
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "easypdf";
}

function outputNames(
  fileName: string,
  splitAfterPage: number,
  totalPages: number,
): readonly [string, string] {
  const base = safeBaseName(fileName);
  return [
    `${base}-pages-1-${splitAfterPage}.pdf`,
    `${base}-pages-${splitAfterPage + 1}-${totalPages}.pdf`,
  ];
}

function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function SplitPdfWorkspace({
  splitEngine = engine,
  inspectFile = inspectInWorker,
  download = downloadBlob,
}: SplitPdfWorkspaceProps = {}) {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [cutInput, setCutInput] = useState("1");
  const splitAfterPage = cutInput === "" ? NaN : Number(cutInput);
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState("En attente de votre fichier.");
  const [isSplitting, setIsSplitting] = useState(false);
  const [results, setResults] = useState<SplitResults | null>(null);
  const abortController = useRef<AbortController | null>(null);
  const workspace = useRef<HTMLElement | null>(null);
  const inspection = useRef<AbortController | null>(null);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => {
      inspection.current?.abort();
      abortController.current?.abort();
    };
  }, []);

  async function selectFile(nextFile: File): Promise<void> {
    if (abortController.current) return;
    inspection.current?.abort();
    const controller = new AbortController();
    inspection.current = controller;
    setFile(null);
    setPageCount(0);
    setResults(null);
    setErrors([]);
    setStatus("Vérification du PDF…");
    try {
      const validation = await inspectFile(nextFile, controller.signal);
      if (controller.signal.aborted) return;
      if (validation.errors.length > 0) {
        setErrors(validation.errors);
        setStatus("Le document ne peut pas être divisé.");
        return;
      }
      setFile(nextFile);
      setPageCount(validation.pageCount);
      setCutInput(String(Math.floor(validation.pageCount / 2)));
      setStatus(`${nextFile.name} prêt à être divisé.`);
    } catch {
      if (controller.signal.aborted) return;
      setErrors(["La vérification du PDF a échoué."]);
      setStatus("Le document ne peut pas être divisé.");
    } finally {
      if (inspection.current === controller) inspection.current = null;
    }
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>): void {
    const nextFile = event.target.files?.[0];
    if (nextFile) void selectFile(nextFile);
    event.target.value = "";
  }

  async function split(): Promise<void> {
    if (!file || abortController.current) return;
    const pointErrors = validateSplitPoint(splitAfterPage, pageCount);
    if (pointErrors.length > 0) {
      setErrors(pointErrors);
      setStatus("Choisissez un point de coupure valide.");
      return;
    }

    const controller = new AbortController();
    abortController.current = controller;
    setErrors([]);
    setResults(null);
    setIsSplitting(true);
    setStatus("Division en cours…");
    try {
      const parts = await splitEngine.split(file, splitAfterPage, {
        signal: controller.signal,
        onProgress: ({ completedParts, totalParts }) => {
          setStatus(`Division en cours : ${completedParts} sur ${totalParts}.`);
        },
      });
      setResults({ parts, names: outputNames(file.name, splitAfterPage, pageCount) });
      setStatus("Division terminée. Vos deux fichiers sont prêts.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setStatus("Division annulée.");
      } else {
        setErrors(["Une erreur inattendue a empêché la division."]);
        setStatus("Échec de la division.");
      }
    } finally {
      abortController.current = null;
      setIsSplitting(false);
    }
  }

  const pointErrors = file ? validateSplitPoint(splitAfterPage, pageCount) : [];

  return (
    <section
      className="workspace"
      aria-labelledby="workspace-title"
      data-ready="false"
      ref={workspace}
    >
      <div className="privacy-note">
        <span className="privacy-icon" aria-hidden="true">✓</span>
        <div>
          <strong>Traitement privé et local</strong>
          <p>Aucun fichier ne quitte votre appareil.</p>
        </div>
      </div>

      <div className="workspace-card">
        <h2 id="workspace-title">Choisissez votre PDF</h2>
        <p className="workspace-intro">Un fichier de 25 Mo et 200 pages maximum.</p>
        <p className="document-warning">
          La division ne nettoie pas le contenu actif : utilisez uniquement un PDF de confiance.
        </p>

        <div
          className="drop-zone"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            if (abortController.current) return;
            if (event.dataTransfer.files.length > 1) {
              inspection.current?.abort();
              setErrors(["Déposez un seul fichier PDF à la fois."]);
              setStatus("Sélection multiple refusée.");
              return;
            }
            const nextFile = event.dataTransfer.files[0];
            if (nextFile) void selectFile(nextFile);
          }}
        >
          <span className="drop-zone-mark" aria-hidden="true">PDF</span>
          <p><strong>Déposez un fichier ici</strong></p>
          <p className="muted">ou sélectionnez-le depuis votre appareil</p>
          <label className="file-button">
            Choisir un fichier PDF
            <input
              className="sr-only"
              type="file"
              accept="application/pdf,.pdf"
              onChange={onFileChange}
              disabled={isSplitting}
            />
          </label>
        </div>

        {file && (
          <div className="split-selection" aria-labelledby="split-selection-title">
            <div className="selection-heading">
              <h3 id="split-selection-title">Document chargé</h3>
              <button
                className="text-button"
                type="button"
                disabled={isSplitting}
                onClick={() => {
                  setFile(null);
                  setPageCount(0);
                  setResults(null);
                  setErrors([]);
                  setStatus("Document retiré.");
                }}
              >Retirer</button>
            </div>
            <p className="loaded-document">{file.name} · {formatBytes(file.size)} · {pageCount} pages</p>
            <label className="split-control">
              <span>Couper après la page</span>
              <input
                type="number"
                min={1}
                max={pageCount - 1}
                step={1}
                value={cutInput}
                disabled={isSplitting}
                onChange={(event) => {
                  setCutInput(event.target.value);
                  setResults(null);
                  setErrors([]);
                  setStatus("");
                }}
                aria-invalid={pointErrors.length > 0}
                aria-describedby="split-help"
              />
            </label>
            <p id="split-help" className="muted">Choisissez une page entre 1 et {pageCount - 1}.</p>
            {pointErrors.length === 0 && (
              <div className="split-preview" aria-label="Aperçu de la division">
                <p><strong>Partie 1</strong> · pages 1 à {splitAfterPage}</p>
                <p><strong>Partie 2</strong> · pages {splitAfterPage + 1} à {pageCount}</p>
              </div>
            )}
          </div>
        )}

        {errors.length > 0 && (
          <div className="error-panel" role="alert">
            <strong>Vérifiez votre document</strong>
            <ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul>
          </div>
        )}

        <div className="status" role="status" aria-live="polite" aria-atomic="true">{status}</div>

        <div className="primary-actions">
          <button
            className="merge-button"
            type="button"
            onClick={() => void split()}
            disabled={!file || isSplitting || pointErrors.length > 0}
          >
            {isSplitting ? "Division en cours…" : "Diviser le PDF"}
          </button>
          {isSplitting && (
            <button
              className="cancel-button"
              type="button"
              onClick={() => abortController.current?.abort()}
            >Annuler</button>
          )}
        </div>

        {results && (
          <section className="split-results" aria-labelledby="results-title">
            <h3 id="results-title">Télécharger les deux parties</h3>
            {results.parts.map((part, index) => (
              <button
                className="download-button"
                type="button"
                key={results.names[index]}
                onClick={() => download(part, results.names[index])}
              >
                Télécharger la partie {index + 1}
                <small>{results.names[index]}</small>
              </button>
            ))}
          </section>
        )}
      </div>
    </section>
  );
}
