"use client";

import {
  type ChangeEvent,
  type DragEvent,
  useEffect,
  useRef,
  useState,
} from "react";

import { createOutputName, validateSelection } from "../domain/merge-pdf";
import type { PdfMergeEngine } from "../domain/PdfMergeEngine";
import { WorkerPdfMergeEngine } from "../infrastructure/WorkerPdfMergeEngine";

interface SelectedFile {
  readonly id: string;
  readonly file: File;
}

const engine = new WorkerPdfMergeEngine();
let fileSequence = 0;

interface MergePdfWorkspaceProps {
  readonly mergeEngine?: PdfMergeEngine;
  readonly download?: (blob: Blob, name: string) => void;
}

function formatBytes(bytes: number): string {
  const format = (value: number) => new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 1,
  }).format(value);

  if (bytes < 1024) {
    return `${format(bytes)} o`;
  }
  if (bytes < 1024 * 1024) {
    return `${format(bytes / 1024)} Ko`;
  }
  return `${format(bytes / 1024 / 1024)} Mo`;
}

function createFileId(file: File): string {
  fileSequence += 1;
  return `${file.name}-${file.size}-${file.lastModified}-${fileSequence}`;
}

function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function MergePdfWorkspace({
  mergeEngine = engine,
  download = downloadBlob,
}: MergePdfWorkspaceProps = {}) {
  const [files, setFiles] = useState<SelectedFile[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState("Ajoutez au moins deux PDF pour commencer.");
  const [isMerging, setIsMerging] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const abortController = useRef<AbortController | null>(null);
  const workspace = useRef<HTMLElement | null>(null);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => abortController.current?.abort();
  }, []);

  function addFiles(incoming: FileList | File[]): void {
    const next = Array.from(incoming).map((file) => ({
      id: createFileId(file),
      file,
    }));
    if (files.length + next.length > 50) {
      setErrors(["Vous pouvez fusionner jusqu’à 50 fichiers à la fois."]);
      setStatus("La sélection dépasse la limite autorisée.");
      return;
    }
    setFiles((current) => [...current, ...next]);
    setErrors([]);
    setStatus(`${next.length} fichier${next.length > 1 ? "s" : ""} ajouté${next.length > 1 ? "s" : ""}.`);
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>): void {
    if (event.target.files?.length) addFiles(event.target.files);
    event.target.value = "";
  }

  function moveFile(index: number, offset: -1 | 1): void {
    setFiles((current) => {
      const target = index + offset;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setStatus("Ordre des fichiers mis à jour.");
  }

  function moveBefore(sourceId: string, targetId: string): void {
    if (sourceId === targetId) return;
    setFiles((current) => {
      const source = current.find((entry) => entry.id === sourceId);
      if (!source) return current;
      const withoutSource = current.filter((entry) => entry.id !== sourceId);
      const targetIndex = withoutSource.findIndex((entry) => entry.id === targetId);
      withoutSource.splice(targetIndex, 0, source);
      return withoutSource;
    });
    setStatus("Ordre des fichiers mis à jour.");
  }

  async function merge(): Promise<void> {
    setErrors([]);
    setStatus("Vérification des fichiers…");
    const validation = await validateSelection(files.map(({ file }) => file));
    if (validation.errors.length) {
      setErrors(validation.errors);
      setStatus("La fusion ne peut pas démarrer.");
      return;
    }

    const controller = new AbortController();
    abortController.current = controller;
    setIsMerging(true);

    try {
      const result = await mergeEngine.merge(files.map(({ file }) => file), {
        signal: controller.signal,
        onProgress: ({ completedDocuments, totalDocuments }) => {
          setStatus(`Fusion en cours : ${completedDocuments} sur ${totalDocuments}.`);
        },
      });
      download(result, createOutputName());
      setStatus(`Fusion terminée : ${validation.pageCount} pages téléchargées.`);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setStatus("Fusion annulée.");
      } else {
        setErrors(["Une erreur inattendue a empêché la fusion."]);
        setStatus("Échec de la fusion.");
      }
    } finally {
      abortController.current = null;
      setIsMerging(false);
    }
  }

  return (
    <section
      className="workspace merge-workspace"
      aria-labelledby="workspace-title"
      data-ready="false"
      ref={workspace}
    >
      <div className="workspace-card">
        <h2 id="workspace-title">Choisissez vos PDF</h2>
        <div
          className="drop-zone"
          data-drag-over={dragOver}
          onDragOver={(event) => {
            event.preventDefault();
            if (!isMerging && event.dataTransfer.types.includes("Files")) {
              event.dataTransfer.dropEffect = "copy";
              setDragOver(true);
            }
          }}
          onDragLeave={(event) => {
            if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
              setDragOver(false);
            }
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragOver(false);
            if (!isMerging && event.dataTransfer.files.length) addFiles(event.dataTransfer.files);
          }}
        >
          <span className="drop-zone-mark" aria-hidden="true">PDF</span>
          <p><strong>{dragOver ? "Relâchez pour ajouter vos fichiers" : "Glissez vos PDF ici"}</strong></p>
          <label className="file-button">
            Choisir des fichiers PDF
            <input
              className="sr-only"
              id="pdf-files"
              type="file"
              accept="application/pdf,.pdf"
              multiple
              onChange={onFileChange}
              disabled={isMerging}
            />
          </label>
        </div>
        <p className="workspace-intro merge-limits">50 fichiers · 25 Mo par fichier · 100 Mo et 200 pages au total</p>

        {files.length > 0 && (
          <div className="selection" aria-labelledby="selection-title">
            <div className="selection-heading">
              <h3 id="selection-title">Ordre de fusion</h3>
              <span>{files.length} fichier{files.length > 1 ? "s" : ""}</span>
            </div>
            <ol className="file-list">
              {files.map((entry, index) => (
                <li
                  className="file-item"
                  draggable={!isMerging}
                  key={entry.id}
                  onDragStart={() => setDraggedId(entry.id)}
                  onDragEnd={() => setDraggedId(null)}
                  onDragOver={(event: DragEvent) => event.preventDefault()}
                  onDrop={() => {
                    if (draggedId) moveBefore(draggedId, entry.id);
                    setDraggedId(null);
                  }}
                >
                  <span className="file-index" aria-hidden="true">{index + 1}</span>
                  <span className="file-details">
                    <strong>{entry.file.name}</strong>
                    <small>{formatBytes(entry.file.size)}</small>
                  </span>
                  <span className="file-actions">
                    <button
                      type="button"
                      onClick={() => moveFile(index, -1)}
                      disabled={index === 0 || isMerging}
                      aria-label={`Monter ${entry.file.name}`}
                    >↑</button>
                    <button
                      type="button"
                      onClick={() => moveFile(index, 1)}
                      disabled={index === files.length - 1 || isMerging}
                      aria-label={`Descendre ${entry.file.name}`}
                    >↓</button>
                    <button
                      className="remove-button"
                      type="button"
                      onClick={() => {
                        setFiles((current) => current.filter(({ id }) => id !== entry.id));
                        setErrors([]);
                        setStatus(`${entry.file.name} retiré.`);
                      }}
                      disabled={isMerging}
                      aria-label={`Retirer ${entry.file.name}`}
                    >×</button>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {errors.length > 0 && (
          <div className="error-panel" role="alert">
            <strong>Vérifiez votre sélection</strong>
            <ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul>
          </div>
        )}

        <div className="status" role="status" aria-live="polite" aria-atomic="true">{status}</div>

        <div className="primary-actions">
          <button
            className="merge-button"
            type="button"
            onClick={() => void merge()}
            disabled={isMerging || files.length < 2}
          >
            {isMerging ? "Fusion en cours…" : `Fusionner ${files.length || "les"} PDF`}
          </button>
          {isMerging && (
            <button className="cancel-button" type="button" onClick={() => abortController.current?.abort()}>
              Annuler
            </button>
          )}
        </div>
        <div className="merge-privacy">
          <span aria-hidden="true">✓</span>
          <p>Aucun fichier ne quitte votre appareil.</p>
        </div>
        <p className="document-warning">
          Utilisez uniquement des PDF de confiance. Le contenu actif peut être conservé.
        </p>
      </div>
    </section>
  );
}
