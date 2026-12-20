"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import { downloadBlob } from "../../pdf-shared/download-blob";
import { getPasswordError } from "../domain/password";
import { protectPdfInWorker } from "../infrastructure/protect-pdf-in-worker";

export function ProtectPdfWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [showPasswords, setShowPasswords] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const workspace = useRef<HTMLElement>(null);
  const active = useRef<AbortController | null>(null);
  const passwordField = useRef<HTMLInputElement>(null);
  const confirmationField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  function clearPasswords(): void {
    if (passwordField.current) passwordField.current.value = "";
    if (confirmationField.current) confirmationField.current.value = "";
    setShowPasswords(false);
  }

  function chooseFile(files: FileList | null): void {
    if (active.current || !files?.length) return;
    if (files.length > 1) {
      setError("Choisissez un seul PDF à la fois.");
      return;
    }
    setFile(files[0]);
    clearPasswords();
    setStatus("");
    setError("");
  }

  async function protect(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!file || active.current) return;
    const password = passwordField.current?.value ?? "";
    const invalid = getPasswordError(password) ?? (confirmationField.current?.value !== password
      ? "Les deux mots de passe doivent être identiques." : undefined);
    if (invalid) {
      setError(invalid);
      setStatus("");
      return;
    }

    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    setStatus("Protection du PDF…");
    try {
      const bytes = await protectPdfInWorker(file, password, controller.signal);
      controller.signal.throwIfAborted();
      const basename = file.name.replace(/\.pdf$/i, "").slice(0, 130) || "document";
      downloadBlob(new Blob([bytes], { type: "application/pdf" }), `${basename}-protege.pdf`);
      setStatus("Copie protégée téléchargée.");
    } catch (reason) {
      setStatus(controller.signal.aborted ? "Protection annulée." : "");
      if (!controller.signal.aborted) {
        setError(reason instanceof Error ? reason.message : "Impossible de protéger ce PDF.");
      }
    } finally {
      clearPasswords();
      active.current = null;
      setBusy(false);
    }
  }

  return (
    <section className="workspace protect-workspace" aria-labelledby="protect-workspace-title" ref={workspace} data-ready="false">
      <form className="workspace-card" onSubmit={(event) => void protect(event)}>
        <h2 id="protect-workspace-title">Choisissez votre PDF</h2>
        <p className="workspace-intro">25 Mo et 200 pages maximum.</p>
        <div className={file ? "reorder-file" : "drop-zone"}
          onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
            event.preventDefault();
            chooseFile(event.dataTransfer.files);
          }}>
          {file ? <p className="loaded-document">{file.name}</p> : <p>Déposez un fichier ici</p>}
          <label className="file-button">
            {file ? "Changer de PDF" : "Choisir un fichier PDF"}
            <input className="sr-only" type="file" accept="application/pdf,.pdf" disabled={busy}
              onChange={(event) => {
                chooseFile(event.currentTarget.files);
                event.currentTarget.value = "";
              }} />
          </label>
        </div>
        {file && (
          <fieldset className="protect-passwords" disabled={busy}>
            <legend>Mot de passe d’ouverture</legend>
            <label className="sign-name">
              Mot de passe
              <input ref={passwordField} type={showPasswords ? "text" : "password"} autoComplete="new-password"
                required spellCheck={false} autoCapitalize="none" aria-describedby="protect-password-help" />
            </label>
            <p className="muted" id="protect-password-help">Choisissez un mot de passe long et unique, puis conservez-le pour rouvrir le PDF.</p>
            <label className="sign-name">
              Confirmer le mot de passe
              <input ref={confirmationField} type={showPasswords ? "text" : "password"} autoComplete="new-password"
                required spellCheck={false} autoCapitalize="none" />
            </label>
            <label className="protect-show-passwords">
              <input type="checkbox" checked={showPasswords} onChange={(event) => setShowPasswords(event.currentTarget.checked)} />
              Afficher les mots de passe
            </label>
          </fieldset>
        )}
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        <div className="primary-actions">
          <button type="submit" className="merge-button" disabled={!file || busy}>Protéger et télécharger le PDF</button>
          {busy && <button className="cancel-button" type="button" onClick={() => active.current?.abort()}>Annuler</button>}
        </div>
      </form>
    </section>
  );
}
