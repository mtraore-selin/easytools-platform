"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  centeredCollage, decodeCollageImage, encodeCollage, getCollageLayout,
  type CollageDirection, type CollageOffsets, type CollagePoint,
} from "../infrastructure/image-collage";
import { CollagePreview } from "./CollagePreview";
import { ImagePicker, useImageSelection } from "./ImagePicker";

function closeBitmap(bitmap: ImageBitmap) {
  bitmap.close();
}

export function AssembleImagesWorkspace() {
  const first = useImageSelection(decodeCollageImage, closeBitmap);
  const second = useImageSelection(decodeCollageImage, closeBitmap);
  const [direction, setDirection] = useState<CollageDirection>("horizontal");
  const [reversed, setReversed] = useState(false);
  const [offsets, setOffsets] = useState<CollageOffsets>(centeredCollage);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const workspace = useRef<HTMLElement>(null);
  const active = useRef<AbortController | null>(null);
  const { image: firstImage } = first;
  const { image: secondImage } = second;
  const composition = useMemo(() => {
    if (!firstImage || !secondImage) return null;
    const images = reversed ? [secondImage, firstImage] as const : [firstImage, secondImage] as const;
    return { images, layout: getCollageLayout(...images, direction, offsets) };
  }, [direction, firstImage, offsets, reversed, secondImage]);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  useEffect(() => {
    if (result) return () => URL.revokeObjectURL(result);
  }, [result]);

  function invalidateExport() {
    setResult(null);
    setError("");
  }

  function resetPositions() {
    setOffsets(centeredCollage);
    invalidateExport();
  }

  function moveImage(index: number, offset: CollagePoint) {
    setOffsets(([firstOffset, secondOffset]) => index === 0 ? [offset, secondOffset] : [firstOffset, offset]);
    invalidateExport();
  }

  async function prepareDownload() {
    if (!composition || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    invalidateExport();
    try {
      const { images, layout } = composition;
      const blob = await encodeCollage(images, layout, controller.signal);
      controller.signal.throwIfAborted();
      setResult(URL.createObjectURL(blob));
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Impossible d’exporter le montage.");
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  const pickers = [{ label: "Image 1", selection: first }, { label: "Image 2", selection: second }];

  return (
    <section className="workspace enhancement-workspace" aria-labelledby="assemble-images-title" data-ready="false" ref={workspace}>
      <div className="workspace-card">
        <h2 id="assemble-images-title">Choisissez deux images à assembler</h2>
        <p className="workspace-intro">JPG, PNG ou WebP fixe · 25 Mo et 16 millions de pixels maximum par image.</p>
        <div className="image-comparison-columns">
          {pickers.map(({ label, selection }) => (
            <ImagePicker label={label} key={label} disabled={busy} preview={{
              ...selection,
              choose: (files) => {
                if (files?.length === 1) resetPositions();
                return selection.choose(files);
              },
            }} />
          ))}
        </div>
        {!composition && (firstImage || secondImage) && !first.loading && !second.loading && (
          <p className="status" role="status">Ajoutez l’autre image pour voir le montage.</p>
        )}
        {composition && (
          <div className="enhancement-layout">
            <CollagePreview {...composition} offsets={offsets} reversed={reversed} disabled={busy} onMove={moveImage} />
            <fieldset className="enhancement-settings collage-settings" disabled={busy}>
              <legend>Disposition</legend>
              <div className="enhancement-comparison" role="group" aria-label="Sens du montage">
                <button className="cancel-button" type="button" aria-pressed={direction === "horizontal"}
                  onClick={() => { if (direction !== "horizontal") { setDirection("horizontal"); resetPositions(); } }}>Côte à côte</button>
                <button className="cancel-button" type="button" aria-pressed={direction === "vertical"}
                  onClick={() => { if (direction !== "vertical") { setDirection("vertical"); resetPositions(); } }}>Vertical</button>
              </div>
              <button className="cancel-button" type="button"
                onClick={() => { setReversed((current) => !current); resetPositions(); }}>Inverser l’ordre</button>
              <button className="cancel-button" type="button" disabled={!offsets.some(({ x, y }) => x || y)}
                onClick={resetPositions}>Recentrer les images</button>
            </fieldset>
          </div>
        )}
        {error && <p className="error-panel" role="alert">{error}</p>}
        {composition && (
          <div className="primary-actions merge-actions collage-actions">
            {result ? (
              <a className="download-button" href={result} download="images-assemblees.png">Télécharger le PNG</a>
            ) : (
              <button className="merge-button" type="button" disabled={busy}
                onClick={() => void prepareDownload()}>{busy ? "Export en cours…" : "Préparer le PNG"}</button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
