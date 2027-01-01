"use client";

import { useState } from "react";
import { downloadBlob } from "../pdf-shared/download-blob";
import { maxJsonBytes, processJson, type JsonMode } from "./format-json";

export function JsonFormatWorkspace() {
  const [mode, setMode] = useState<JsonMode>("format");
  const [source, setSource] = useState("");
  const [result, setResult] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function clearFeedback() {
    setResult(undefined);
    setError("");
  }

  async function load(file: File) {
    clearFeedback();
    if (file.size > maxJsonBytes) {
      setError("Choisissez un fichier JSON de 512 Ko maximum.");
      return;
    }
    setBusy(true);
    try {
      setSource(new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()));
    } catch {
      setError("Impossible de lire ce fichier. Choisissez un fichier JSON en UTF-8.");
    } finally { setBusy(false); }
  }

  const action = { format: "Formater", validate: "Valider", minify: "Minifier" }[mode];

  return (
    <section className="workspace source-workspace" aria-labelledby="json-workspace-title">
      <form className="workspace-card" onSubmit={(event) => {
        event.preventDefault();
        clearFeedback();
        try {
          setResult(processJson(source, mode));
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : "Impossible de traiter le JSON.");
        }
      }}>
        <h2 id="json-workspace-title">Préparez votre JSON</h2>
        <div className="data-controls">
          <label className="sign-page">Opération
            <select value={mode} disabled={busy} onChange={(event) => {
              setMode(event.target.value as JsonMode);
              clearFeedback();
            }}>
              <option value="format">Formater</option>
              <option value="validate">Valider</option>
              <option value="minify">Minifier</option>
            </select>
          </label>
          <label className="file-button">Importer un fichier JSON
            <input className="sr-only" type="file" accept=".json,application/json" disabled={busy} onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void load(file);
            }} />
          </label>
        </div>
        <div className="source-layout">
          <div className="source-editor">
            <label className="source-label" htmlFor="json-source">JSON d’origine</label>
            <textarea id="json-source" value={source} disabled={busy} spellCheck={false} onChange={(event) => {
              setSource(event.target.value);
              clearFeedback();
            }} />
          </div>
          {mode !== "validate" && <div className="source-editor">
            <label className="source-label" htmlFor="json-result">Résultat JSON</label>
            <textarea id="json-result" value={result ?? ""} readOnly />
          </div>}
        </div>
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{busy ? "Lecture du fichier…" : result !== undefined ? "JSON valide." : ""}</p>
        <div className="primary-actions merge-actions">
          <button type="submit" className="merge-button" disabled={busy || !source.trim()}>{action} le JSON</button>
          {mode !== "validate" && result !== undefined && <button type="button" className="download-button" onClick={() =>
            downloadBlob(new Blob([result], { type: "application/json" }), "resultat.json")}>Télécharger le JSON</button>}
        </div>
      </form>
    </section>
  );
}
