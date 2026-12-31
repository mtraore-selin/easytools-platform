"use client";

import { useEffect, useRef, useState } from "react";

export function SpeechWorkspace() {
  const [text, setText] = useState("");
  const [language, setLanguage] = useState("fr-fr");
  const [audio, setAudio] = useState("");
  const [phase, setPhase] = useState<"loading" | "speaking" | null>(null);
  const busy = phase !== null;
  const [error, setError] = useState("");
  const active = useRef<Worker | null>(null);

  useEffect(() => () => active.current?.terminate(), []);
  useEffect(() => {
    if (audio) return () => URL.revokeObjectURL(audio);
  }, [audio]);

  function cancel() {
    active.current?.terminate();
    active.current = null;
    setPhase(null);
  }

  function synthesize() {
    if (active.current || !text.trim()) return;
    setError("");
    setAudio("");
    setPhase("loading");
    try {
      const worker = new Worker("/speech/synthesize.worker.js", { type: "module" });
      active.current = worker;
      worker.onmessage = (event: MessageEvent<{ waveform?: Uint8Array<ArrayBuffer>; error?: string; ready?: boolean }>) => {
        if (active.current !== worker) return;
        const { waveform, error, ready } = event.data;
        if (ready) {
          setPhase("speaking");
          return;
        }
        if (waveform) setAudio(URL.createObjectURL(new Blob([waveform], { type: "audio/wav" })));
        else setError(error ?? "Impossible de générer l’audio.");
        cancel();
      };
      worker.onerror = () => {
        setError("Impossible de démarrer la synthèse vocale.");
        cancel();
      };
      worker.postMessage({ text, language });
    } catch {
      setError("Impossible de démarrer la synthèse vocale.");
      cancel();
    }
  }

  return (
    <section className="workspace" aria-labelledby="speech-title">
      <div className="workspace-card">
        <h2 id="speech-title">Préparez votre texte</h2>
        <p className="workspace-intro">Voix neuronale locale · 5 000 caractères maximum.</p>
        <label className="sign-page">Langue
          <select value={language} disabled={busy} onChange={(event) => {
            setLanguage(event.target.value);
            setAudio("");
            setError("");
          }}>
            <option value="fr-fr">Français</option>
            <option value="en-us">Anglais</option>
          </select>
        </label>
        <div className="source-editor latex-editor">
          <label htmlFor="speech-source">Texte à lire</label>
          <textarea id="speech-source" maxLength={5000} value={text} disabled={busy} onChange={(event) => {
            setText(event.target.value);
            setAudio("");
            setError("");
          }} />
        </div>
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">
          {phase === "loading" && "Chargement de la voix… Le premier chargement peut prendre un moment."}
          {phase === "speaking" && "Synthèse vocale en cours…"}
          {audio && "Votre audio est prêt."}
        </p>
        {audio && <audio className="media-preview" controls src={audio} aria-label="Écouter le résultat" />}
        <div className="primary-actions merge-actions">
          <button type="button" className="merge-button" disabled={busy || !text.trim()} onClick={synthesize}>Générer le WAV</button>
          {busy && <button type="button" className="cancel-button" onClick={cancel}>Annuler</button>}
          {audio && <a className="download-button" href={audio} download="lecture.wav">Télécharger le WAV</a>}
        </div>
      </div>
    </section>
  );
}
