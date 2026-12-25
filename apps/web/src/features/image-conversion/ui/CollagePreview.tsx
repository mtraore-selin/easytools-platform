"use client";

import { useEffect, useRef } from "react";
import { paintCollage, type CollageOffsets, type CollagePoint, type getCollageLayout } from "../infrastructure/image-collage";

const arrows: Record<string, CollagePoint> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

export function CollagePreview({ images, layout, offsets, reversed, disabled, onMove }: {
  readonly images: readonly [ImageBitmap, ImageBitmap];
  readonly layout: ReturnType<typeof getCollageLayout>;
  readonly offsets: CollageOffsets;
  readonly reversed: boolean;
  readonly disabled: boolean;
  readonly onMove: (index: number, offset: CollagePoint) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; start: CollagePoint; scaleX: number; scaleY: number } | null>(null);
  const paddingX = Math.ceil(layout.presetWidth * .18);
  const paddingY = Math.ceil(layout.presetHeight * .18);
  const width = layout.presetWidth + 2 * paddingX;
  const height = layout.presetHeight + 2 * paddingY;
  const scale = Math.min(1, 720 / width, 420 / height);

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (context) paintCollage(context, images, { ...layout, width, height, origin: { x: -paddingX, y: -paddingY } });
  }, [height, images, layout, paddingX, paddingY, width]);

  function move(index: number, { x, y }: CollagePoint) {
    const anchor = layout.anchors[index];
    const image = images[index];
    const next = {
      x: Math.max(-paddingX - anchor.x, Math.min(width - paddingX - anchor.x - image.width, Math.round(x))),
      y: Math.max(-paddingY - anchor.y, Math.min(height - paddingY - anchor.y - image.height, Math.round(y))),
    };
    if (next.x !== offsets[index].x || next.y !== offsets[index].y) onMove(index, next);
  }

  function bounds(position: CollagePoint, size: { width: number; height: number }) {
    return {
      left: `${(position.x + paddingX) / width * 100}%`,
      top: `${(position.y + paddingY) / height * 100}%`,
      width: `${size.width / width * 100}%`,
      height: `${size.height / height * 100}%`,
    };
  }

  return (
    <section className="image-conversion-result" aria-label="Aperçu du montage">
      <p className="muted">Glissez les images pour les placer. Le cadre en pointillés délimite le PNG.</p>
      <div className="orientation-preview">
        <div className="collage-frame" ref={frame}>
          <canvas className="transparent-preview" role="img" aria-label="Images assemblées" ref={canvas}
            width={Math.max(1, Math.round(width * scale))} height={Math.max(1, Math.round(height * scale))} />
          <div className="collage-export-bounds" aria-hidden="true" style={bounds(layout.origin, layout)} />
          {images.map((image, index) => {
            const number = reversed ? 2 - index : index + 1;
            return (
              <button type="button" className="collage-drag-target" key={number} disabled={disabled}
                aria-label={`Déplacer l’image ${number}`} aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
                style={bounds(layout.positions[index], image)}
                onPointerDown={(event) => {
                  if (disabled || drag.current || !event.isPrimary || event.button !== 0 || !frame.current) return;
                  const rect = frame.current.getBoundingClientRect();
                  event.currentTarget.setPointerCapture(event.pointerId);
                  drag.current = {
                    id: event.pointerId, x: event.clientX, y: event.clientY, start: offsets[index],
                    scaleX: width / rect.width, scaleY: height / rect.height,
                  };
                }}
                onPointerMove={(event) => {
                  const current = drag.current;
                  if (disabled || !current || current.id !== event.pointerId || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
                  move(index, {
                    x: current.start.x + (event.clientX - current.x) * current.scaleX,
                    y: current.start.y + (event.clientY - current.y) * current.scaleY,
                  });
                }}
                onLostPointerCapture={(event) => {
                  if (drag.current?.id === event.pointerId) drag.current = null;
                }}
                onKeyDown={(event) => {
                  const delta = arrows[event.key];
                  if (!delta || event.altKey || event.ctrlKey || event.metaKey) return;
                  event.preventDefault();
                  const step = event.shiftKey ? 10 : 1;
                  move(index, { x: offsets[index].x + delta.x * step, y: offsets[index].y + delta.y * step });
                }}
              />
            );
          })}
        </div>
      </div>
      <p className="muted">
        {layout.outputWidth} × {layout.outputHeight} px
        {(layout.outputWidth < layout.width || layout.outputHeight < layout.height) && " · réduit pour l’export"}
      </p>
    </section>
  );
}
