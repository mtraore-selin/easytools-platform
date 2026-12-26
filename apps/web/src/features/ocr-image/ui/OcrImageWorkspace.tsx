"use client";

import { useEffect, useRef, useState } from "react";

import { imageFormats } from "../../image-conversion/domain/image-formats";
import { encodeCanvasImage } from "../../image-conversion/infrastructure/raster-image";
import { RasterImageWorkspace, type LoadedRasterImage } from "../../image-conversion/ui/RasterImageWorkspace";
import { createOcrClient, type OcrLanguage } from "../../ocr-shared/ocr-client";
import { ExtractedTextResult } from "../../text-shared/ExtractedTextResult";

function OcrImageEditor({ file, bitmap, format, signal }: LoadedRasterImage) {
  const [language, setLanguage] = useState<OcrLanguage>("fra");
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const preview = useRef<HTMLCanvasElement>(null);
  const active = useRef<AbortController | null>(null);
  const scale = Math.min(1, 540 / bitmap.width, 320 / bitmap.height);
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const basename = file.name.replace(imageFormats[format].extension, "").slice(0, 130) || "image";

  useEffect(() => {
    const context = preview.current?.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
  }, [bitmap, width, height]);

  async function recognize(): Promise<void> {
    if (active.current) return;
    const controller = new AbortController();
    const operation = AbortSignal.any([signal, controller.signal]);
    active.current = controller;
    setBusy(true);
    setText("");
    setError("");
    setStatus("Reconnaissance du texte en cours…");
    let client: ReturnType<typeof createOcrClient> | undefined;
    try {
      const { blob } = await encodeCanvasImage(bitmap, bitmap.width, bitmap.height, "png", { alpha: true }, operation);
      client = createOcrClient(language, "text");
      const result = await client.recognize(blob, operation);
      operation.throwIfAborted();
      setText(result.text);
      setStatus(result.text ? "Texte prêt à copier." : "Aucun texte reconnu. Essayez une image plus nette ou vérifiez la langue.");
    } catch (reason) {
      if (!signal.aborted) {
        setStatus(controller.signal.aborted ? "Reconnaissance annulée." : "");
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : "Impossible de reconnaître le texte.");
        }
      }
    } finally {
      client?.close();
      active.current = null;
      if (!signal.aborted) setBusy(false);
    }
  }

  return (
    <div className="enhancement-layout">
      <div className="orientation-preview">
        <canvas role="img" aria-label="Aperçu de l’image à lire" ref={preview} width={width} height={height} />
      </div>
      <div>
        <label className="sign-page">
          Langue du texte
          <select value={language} disabled={busy} onChange={(event) => {
            setLanguage(event.currentTarget.value as OcrLanguage);
            setText("");
            setStatus("");
            setError("");
          }}>
            <option value="fra">Français</option>
            <option value="eng">Anglais</option>
          </select>
        </label>
        <div className="primary-actions image-ocr-actions">
          <button type="button" className="merge-button" disabled={busy} onClick={() => void recognize()}>
            Reconnaître le texte
          </button>
          {busy && <button className="cancel-button" type="button" onClick={() => active.current?.abort()}>Annuler</button>}
        </div>
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        {text && <ExtractedTextResult text={text} title="Texte reconnu" filename={`${basename}-texte.txt`} />}
      </div>
    </div>
  );
}

export function OcrImageWorkspace() {
  return <RasterImageWorkspace title="Choisissez une image à lire" Editor={OcrImageEditor} />;
}
