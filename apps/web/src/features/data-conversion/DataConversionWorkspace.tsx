"use client";

import { useState } from "react";
import { downloadBlob } from "../pdf-shared/download-blob";
import { convertData } from "./data-formats";

const maxBytes = 512 * 1024;
const maxEncodedBytes = 4 * Math.ceil(maxBytes / 3);
const names = { xml: "XML", yaml: "YAML", json: "JSON", txt: "TXT", base64: "Base64" } as const;
const syntaxTypes = { xml: "application/xml", yaml: "application/yaml", json: "application/json", txt: "text/plain", base64: "text/plain" } as const;

export function DataConversionWorkspace({ format }: { format: "xml" | "yaml" | "base64" }) {
  const [reverse, setReverse] = useState(false);
  const [source, setSource] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const first = format === "base64" ? "txt" : format;
  const second = format === "base64" ? "base64" : "json";
  const from = reverse ? second : first;
  const to = reverse ? first : second;
  const limit = from === "base64" ? maxEncodedBytes : maxBytes;
  const sizeError = "Le contenu dépasse la taille maximale prise en charge.";

  function update(value: string) {
    if (value.length > limit || new TextEncoder().encode(value).length > limit) {
      setError(sizeError);
      return;
    }
    setSource(value);
    setResult("");
    setError("");
  }

  async function load(file?: File) {
    if (!file || busy) return;
    if (file.size > limit) {
      setError(sizeError);
      return;
    }
    setBusy(true);
    try {
      update(new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()));
    } catch {
      setError("Impossible de lire ce fichier. Choisissez un document UTF-8.");
    } finally { setBusy(false); }
  }

  return (
    <section className="workspace source-workspace" aria-labelledby="data-conversion-title">
      <div className="workspace-card">
        <h2 id="data-conversion-title">Préparez vos données</h2>
        <div className="data-controls">
          <label className="sign-page">Sens de conversion
            <select value={reverse ? "reverse" : "forward"} disabled={busy} onChange={(event) => {
              setReverse(event.target.value === "reverse");
              setResult("");
              setError("");
            }}>
              <option value="forward">{names[first]} → {names[second]}</option>
              <option value="reverse">{names[second]} → {names[first]}</option>
            </select>
          </label>
          <label className="file-button">Importer un fichier
            <input className="sr-only" type="file" accept={from === "yaml" ? ".yaml,.yml" : from === "base64" ? ".base64,.txt" : `.${from}`} disabled={busy} onChange={(event) => {
              void load(event.currentTarget.files?.[0]);
              event.currentTarget.value = "";
            }} />
          </label>
        </div>
        {format === "xml" && <p className="muted">Les éléments XML deviennent des objets JSON avec leur nom, leurs attributs et leurs enfants.</p>}
        <div className="source-layout">
          <div className="source-editor">
            <label htmlFor="data-source" className="source-label">Entrée {names[from]}</label>
            <textarea id="data-source" value={source} disabled={busy} onChange={(event) => update(event.target.value)} />
          </div>
          <div className="source-editor">
            <label htmlFor="data-result" className="source-label">Résultat {names[to]}</label>
            <textarea id="data-result" value={result} readOnly />
          </div>
        </div>
        {error && <p role="alert" className="error-panel">{error}</p>}
        <div className="primary-actions merge-actions">
          <button type="button" className="merge-button" disabled={busy || !source.trim()} onClick={() => {
            try {
              setResult(convertData(source, from, to));
              setError("");
            } catch (reason) {
              setResult("");
              setError(reason instanceof Error ? reason.message : "Impossible de convertir ces données.");
            }
          }}>Convertir en {names[to]}</button>
          {result && <button type="button" className="download-button" onClick={() =>
            downloadBlob(new Blob([result], { type: `${syntaxTypes[to]};charset=utf-8` }), `conversion.${to}`)}>Télécharger le {names[to]}</button>}
        </div>
      </div>
    </section>
  );
}
