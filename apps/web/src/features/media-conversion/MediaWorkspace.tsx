"use client";

import type { MediaTool } from "@easytools/tool-manifest";
import { useEffect, useRef, useState } from "react";

export function MediaWorkspace({ tool }: { tool: MediaTool }) {
  const [file, setFile] = useState<File>();
  const [result, setResult] = useState<{ url: string; name: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const active = useRef<AbortController | null>(null);
  const workspace = useRef<HTMLElement>(null);
  const output = tool.output.toUpperCase();
  const formats = tool.extensions.map((extension) => extension.toUpperCase()).join(", ");

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  useEffect(() => {
    if (result) return () => URL.revokeObjectURL(result.url);
  }, [result]);

  function choose(files: FileList | null) {
    if (active.current || !files?.length) return;
    setError("");
    setStatus("");
    setResult(undefined);
    setFile(undefined);
    if (files.length !== 1) {
      setError("Choisissez un seul fichier à la fois.");
      return;
    }
    const source = files[0];
    const extension = /\.([^.]+)$/.exec(source.name)?.[1].toLowerCase();
    if (!extension || !tool.extensions.includes(extension) || !source.size) {
      setError(`Choisissez un fichier au format ${formats}.`);
      return;
    }
    if (source.size > tool.limits.maxFileBytes) {
      setError("Le fichier dépasse 50 Mo.");
      return;
    }
    setFile(source);
  }

  async function convert() {
    if (active.current || !file) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setProgress(null);
    setResult(undefined);
    setError("");
    setStatus("Chargement du moteur de conversion…");
    try {
      const { convertMedia } = await import("./convert-media");
      const blob = await convertMedia(file, tool, controller.signal, (value) => {
        setStatus("Conversion du fichier…");
        setProgress(value);
      });
      controller.signal.throwIfAborted();
      const basename = file.name.replace(/\.[^.]+$/, "").trim().slice(0, 130) || "conversion";
      setResult({ url: URL.createObjectURL(blob), name: `${basename}.${tool.output}` });
      setStatus(`Votre fichier ${output} est prêt.`);
    } catch (reason) {
      if (!workspace.current) return;
      setStatus(controller.signal.aborted ? "Conversion annulée." : "");
      if (!controller.signal.aborted) {
        setError(reason instanceof Error && !reason.message.includes("called FFmpeg.terminate")
          ? reason.message : "La conversion a pris trop de temps. Essayez un fichier plus court.");
      }
    } finally {
      active.current = null;
      if (workspace.current) setBusy(false);
    }
  }

  return (
    <section className="workspace" aria-labelledby="media-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="media-title">Choisissez votre fichier</h2>
        <p className="workspace-intro">{formats} · 50 Mo maximum.</p>
        <div className={file ? "reorder-file" : "drop-zone"} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault();
          choose(event.dataTransfer.files);
        }}>
          {file ? <p className="loaded-document">{file.name}</p> : <p>Déposez un fichier ici</p>}
          <label className="file-button">
            {file ? "Changer de fichier" : "Choisir un fichier"}
            <input className="sr-only" type="file" accept={tool.extensions.map((extension) => `.${extension}`).join(",")} disabled={busy}
              onChange={(event) => {
                choose(event.currentTarget.files);
                event.currentTarget.value = "";
              }} />
          </label>
        </div>
        {tool.output === "gif" && <p className="muted">Le GIF utilise les 15 premières secondes de la vidéo.</p>}
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        {busy && (
          <>
            <progress aria-label="Progression de la conversion" max={100} value={progress ?? undefined} />
            <button type="button" className="cancel-button" onClick={() => active.current?.abort()}>Annuler</button>
          </>
        )}
        {result && (
          <>
            {tool.output === "mp3" && <audio className="media-preview" controls src={result.url} aria-label="Écouter le résultat" />}
            {tool.output === "mp4" && <video className="media-preview" controls playsInline src={result.url} aria-label="Visionner le résultat" />}
            {/* eslint-disable-next-line @next/next/no-img-element -- Local image with a managed object URL. */}
            {tool.output === "gif" && <img className="media-preview" src={result.url} alt="Aperçu du GIF converti" />}
          </>
        )}
        <div className="primary-actions merge-actions">
          {result
            ? <a className="download-button" href={result.url} download={result.name}>Télécharger le {output}</a>
            : <button className="merge-button" type="button" onClick={() => void convert()} disabled={!file || busy}>Convertir en {output}</button>}
        </div>
      </div>
    </section>
  );
}
