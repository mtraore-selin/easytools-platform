"use client";

import { useState } from "react";
import { downloadBlob } from "../pdf-shared/download-blob";
import { decryptData, encryptData, generateEncryptionKey, maxDataBytes, maxEncryptedBytes, type SecretMode } from "./encrypted-data";

type Result = { blob: Blob; name: string; text?: string };

export function LocalEncryptionWorkspace() {
  const [decrypt, setDecrypt] = useState(false);
  const [secretMode, setSecretMode] = useState<SecretMode>("phrase");
  const [secret, setSecret] = useState("");
  const [visible, setVisible] = useState(false);
  const [text, setText] = useState("");
  const [file, setFile] = useState<File>();
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const limit = decrypt ? maxEncryptedBytes : maxDataBytes;

  function clearOutput() {
    setResult(undefined);
    setError("");
  }

  function changeOperation(value: boolean) {
    setDecrypt(value);
    setText("");
    setFile(undefined);
    setSecret("");
    setVisible(false);
    clearOutput();
  }

  async function process() {
    clearOutput();
    setBusy(true);
    try {
      const data = file ? new Uint8Array(await file.arrayBuffer()) : new TextEncoder().encode(text);
      if (decrypt) {
        setResult(await decryptData(data, secret));
      } else {
        const blob = await encryptData(data, file?.name ?? null, secret, secretMode);
        setResult({ blob, name: "donnees.easycrypt" });
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Impossible de traiter les données.");
    } finally { setBusy(false); }
  }

  return (
    <section className="workspace source-workspace" aria-labelledby="encryption-title">
      <form className="workspace-card" onSubmit={(event) => {
        event.preventDefault();
        if (!busy && secret && (file || (!decrypt && text))) void process();
      }}>
        <h2 id="encryption-title">Chiffrement AES‑256‑GCM</h2>
        <div className="data-controls">
          <label className="sign-page">Opération
            <select value={decrypt ? "decrypt" : "encrypt"} disabled={busy} onChange={(event) => changeOperation(event.target.value === "decrypt")}>
              <option value="encrypt">Chiffrer</option>
              <option value="decrypt">Déchiffrer</option>
            </select>
          </label>
          {!decrypt && <label className="sign-page">Type de secret
            <select value={secretMode} disabled={busy} onChange={(event) => {
              setSecretMode(event.target.value === "key" ? "key" : "phrase");
              setSecret("");
              setVisible(false);
              clearOutput();
            }}>
              <option value="phrase">Phrase secrète</option>
              <option value="key">Clé hexadécimale</option>
            </select>
          </label>}
        </div>
        <div className="data-controls">
          <label className="file-button">{decrypt ? "Importer un fichier .easycrypt" : "Choisir un fichier (10 Mo max.)"}
            <input className="sr-only" type="file" accept={decrypt ? ".easycrypt" : undefined} disabled={busy} onChange={(event) => {
              const selected = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (!selected) return;
              clearOutput();
              setFile(undefined);
              if (selected.size > limit) setError("Le fichier dépasse la taille maximale prise en charge.");
              else setFile(selected);
            }} />
          </label>
          {file && <button type="button" className="cancel-button" disabled={busy} onClick={() => {
            setFile(undefined);
            clearOutput();
          }}>Retirer le fichier</button>}
        </div>
        {file && <p className="muted">{file.name}</p>}
        {!decrypt && !file && <div className="source-editor latex-editor">
          <label className="source-label" htmlFor="encryption-input">Texte à chiffrer</label>
          <textarea id="encryption-input" rows={5} maxLength={maxDataBytes} value={text} disabled={busy} spellCheck={false} onChange={(event) => {
            setText(event.target.value);
            clearOutput();
          }} />
        </div>}
        <div className="data-controls">
          <label className="sign-name">{decrypt ? "Phrase secrète ou clé" : secretMode === "key" ? "Clé hexadécimale" : "Phrase secrète"}
            <input type={visible ? "text" : "password"} value={secret} maxLength={1024} disabled={busy}
              autoComplete="off" autoCapitalize="off" spellCheck={false} onChange={(event) => {
                setSecret(event.target.value);
                clearOutput();
              }} />
          </label>
          <button type="button" className="cancel-button" onClick={() => setVisible(!visible)}>
            {visible ? "Masquer le secret" : "Afficher le secret"}
          </button>
          {!decrypt && secretMode === "key" && <button type="button" className="cancel-button" disabled={busy} onClick={() => {
            clearOutput();
            try {
              setSecret(generateEncryptionKey());
              setVisible(true);
            } catch (reason) {
              setError(reason instanceof Error ? reason.message : "Impossible de générer la clé.");
            }
          }}>Générer une clé</button>}
        </div>
        {!decrypt && <p className="muted">Conservez le secret séparément du fichier chiffré. Il sera nécessaire pour le déchiffrer.</p>}
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">
          {busy && (decrypt ? "Déchiffrement en cours…" : "Chiffrement en cours…")}
          {result && (decrypt ? "Données déchiffrées." : "Fichier chiffré prêt à télécharger.")}
        </p>
        {result?.text !== undefined && <div className="source-editor latex-editor">
          <label className="source-label" htmlFor="decrypted-text">Texte déchiffré</label>
          <textarea id="decrypted-text" rows={5} value={result.text} readOnly />
        </div>}
        <div className="primary-actions merge-actions">
          <button type="submit" className="merge-button" disabled={busy || !secret || (!file && (decrypt || !text))}>
            {decrypt ? "Déchiffrer" : "Chiffrer"}
          </button>
          {result && <button type="button" className="download-button" onClick={() => downloadBlob(result.blob, result.name)}>
            {decrypt ? "Télécharger le résultat" : "Télécharger le fichier chiffré"}
          </button>}
        </div>
      </form>
    </section>
  );
}
