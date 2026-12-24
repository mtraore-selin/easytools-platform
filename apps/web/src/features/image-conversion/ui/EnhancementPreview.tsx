"use client";

import { useEffect, useRef, useState } from "react";
import { applyRasterEdit, type RasterEdit } from "../domain/raster-edit";
import { prepareRasterPreview } from "../infrastructure/prepare-raster-preview";

export function EnhancementPreview({ file, edit }: { readonly file: File; readonly edit: Exclude<RasterEdit, { kind: "grayscale" }> }) {
  const [loaded, setLoaded] = useState<{ file: File; pixels: ImageData } | null>(null);
  const [problem, setProblem] = useState<{ file: File; message: string } | null>(null);
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pixels = loaded?.file === file ? loaded.pixels : null;
  const error = problem?.file === file ? problem.message : null;
  const showOriginal = originalFile === file;

  useEffect(() => {
    const controller = new AbortController();
    void prepareRasterPreview(file, controller.signal).then((image) => {
      if (!controller.signal.aborted) setLoaded({ file, pixels: image });
    }).catch((reason) => {
      if (!controller.signal.aborted) {
        setProblem({ file, message: reason instanceof Error ? reason.message : "Impossible d’afficher l’aperçu." });
      }
    });
    return () => controller.abort();
  }, [file]);

  useEffect(() => {
    if (!pixels) return;
    canvas.current?.getContext("2d")?.putImageData(pixels, 0, 0);
  }, [pixels]);

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!pixels || !context) return;
    if (showOriginal) {
      context.putImageData(pixels, 0, 0);
      return;
    }

    // Keep the last frame visible while the user moves a slider.
    const timer = setTimeout(() => {
      const preview = context.createImageData(pixels.width, pixels.height);
      preview.data.set(pixels.data);
      applyRasterEdit(preview, edit);
      context.putImageData(preview, 0, 0);
    }, 120);
    return () => clearTimeout(timer);
  }, [pixels, edit, showOriginal]);

  return (
    <section className="image-conversion-result live-enhancement-preview" aria-labelledby="enhancement-preview-title">
      <h3 id="enhancement-preview-title">Aperçu en direct</h3>
      {error && <p className="error-panel" role="alert">{error}</p>}
      {!pixels && !error && <p className="muted" role="status">Chargement de l’aperçu…</p>}
      {pixels && (
        <>
          <canvas className="transparent-preview" ref={canvas} role="img"
            aria-label={showOriginal ? "Image originale" : edit.kind === "colors" ? "Image aux couleurs ajustées" : "Image améliorée"}
            width={pixels.width} height={pixels.height} />
          <div className="enhancement-comparison" role="group" aria-label="Image à afficher">
            <button type="button" className="cancel-button" aria-pressed={showOriginal} onClick={() => setOriginalFile(file)}>Avant</button>
            <button type="button" className="cancel-button" aria-pressed={!showOriginal} onClick={() => setOriginalFile(null)}>Après</button>
          </div>
        </>
      )}
    </section>
  );
}
