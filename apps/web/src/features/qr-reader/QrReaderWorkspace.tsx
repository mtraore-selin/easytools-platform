"use client";

import { useEffect, useRef, useState } from "react";
import { rasterImageAccept } from "../image-conversion/domain/raster-format";
import { ExtractedTextResult } from "../text-shared/ExtractedTextResult";
import { readQrCode } from "./read-qr-code";

export function QrReaderWorkspace() {
  const active = useRef<AbortController | null>(null);
  const [fileName, setFileName] = useState("");
  const [result, setResult] = useState<string>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => () => active.current?.abort(), []);

  async function load(file: File) {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setFileName(file.name);
    setResult(undefined);
    setError("");
    setBusy(true);
    try {
      const text = await readQrCode(file, controller.signal);
      if (!controller.signal.aborted) setResult(text);
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Impossible de lire le QR code.");
    } finally {
      if (active.current === controller) {
        active.current = null;
        if (!controller.signal.aborted) setBusy(false);
      }
    }
  }

  return (
    <section className="workspace source-workspace" aria-labelledby="qr-reader-title">
      <div className="workspace-card">
        <h2 id="qr-reader-title">Importez une image avec un QR code</h2>
        <p className="workspace-intro">JPG, PNG ou WebP fixe · 25 Mo et 16 millions de pixels maximum.</p>
        <div className="drop-zone" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault();
          const file = event.dataTransfer.files[0];
          if (file) void load(file);
        }}>
          <p>{fileName || "Déposez une image ici"}</p>
          <label className="file-button">{fileName ? "Changer d’image" : "Choisir une image"}
            <input className="sr-only" type="file" accept={rasterImageAccept} onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void load(file);
            }} />
          </label>
        </div>
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{busy ? "Recherche d’un QR code…" : result !== undefined ? "QR code détecté." : ""}</p>
        {result !== undefined && <ExtractedTextResult text={result} title="Contenu du QR code" filename="qr-code.txt" />}
      </div>
    </section>
  );
}
