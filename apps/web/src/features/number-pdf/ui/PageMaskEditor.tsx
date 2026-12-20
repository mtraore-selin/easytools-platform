"use client";

import { useRef, useState, type PointerEvent } from "react";

import { MAX_PAGE_SELECTION_LENGTH } from "../../remove-pdf/domain/page-selection";
import { maxPageMasks, pageMaskScale, type PageMaskBounds } from "../domain/page-mask";
import { pageMaskPresets } from "../domain/page-mask-presets";

export interface PageMaskDraft {
  readonly id: number;
  readonly bounds: PageMaskBounds;
  readonly selection: string;
  readonly sourcePreset?: { readonly firstPage: number; readonly id: string };
}

interface PageMaskEditorProps {
  readonly mode?: "redact";
  readonly masks: readonly (PageMaskDraft & { readonly error?: string })[];
  readonly pageCount: number;
  readonly drawing: boolean;
  readonly previewReady: boolean;
  readonly onDraw: () => void;
  readonly onAdd: () => void;
  readonly onPreset?: (bounds: PageMaskBounds) => void;
  readonly onChange: (mask: PageMaskDraft) => void;
  readonly onRemove: (id: number) => void;
}

const edges = [
  ["left", "Gauche"], ["top", "Haut"], ["right", "Droite"], ["bottom", "Bas"],
] as const;

export function PageMaskEditor({
  mode, masks, pageCount, drawing, previewReady, onDraw, onAdd, onPreset, onChange, onRemove,
}: PageMaskEditorProps) {
  const canAdd = previewReady && masks.length < maxPageMasks;
  const [presetId, setPresetId] = useState<string>(pageMaskPresets[0].id);
  const preset = pageMaskPresets.find(({ id }) => id === presetId) ?? pageMaskPresets[0];
  return (
    <fieldset className="page-mask-settings">
      <legend>{mode === "redact" ? "Zones à caviarder" : "Masquer les anciens numéros"}</legend>
      {onPreset && <>
        <p className="muted">Les zones sont recouvertes de blanc. Le contenu d’origine reste dans le PDF.</p>
        <label className="sign-page page-mask-preset">
          Préréglage de masquage
          <select value={presetId} onChange={(event) => setPresetId(event.currentTarget.value)}>
            {pageMaskPresets.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <button className="sign-apply" type="button" disabled={!canAdd || drawing} onClick={() => onPreset(preset.bounds)}>
          Ajouter le préréglage
        </button>
      </>}
      <button className="sign-apply" type="button" disabled={!canAdd || drawing} onClick={onDraw}
        data-drawing={mode === "redact" && drawing ? "true" : undefined}>
        {mode === "redact" && drawing ? "Tracé en cours" : "Tracer une zone sur l’aperçu"}
      </button>
      <button className="sign-apply" type="button" disabled={!canAdd || drawing} onClick={onAdd}>
        Ajouter une zone réglable
      </button>
      {masks.length === maxPageMasks && <p className="muted">{maxPageMasks} zones maximum.</p>}
      {masks.map((mask, index) => (
        <fieldset className="page-mask-settings page-mask-entry" key={mask.id}>
          <legend>Zone {index + 1}</legend>
          {!mask.sourcePreset && <label className="sign-name">
            {mode === "redact" ? "Pages à caviarder" : "Pages à masquer"}
            <input type="text" maxLength={MAX_PAGE_SELECTION_LENGTH} placeholder="1, 4-6"
              value={mask.selection} aria-invalid={Boolean(mask.error)}
              aria-describedby={mask.error ? `page-mask-error-${mask.id}` : undefined}
              onChange={(event) => onChange({ ...mask, selection: event.currentTarget.value })} />
          </label>}
          {mask.error && <p className="error-panel" id={`page-mask-error-${mask.id}`}>{mask.error}</p>}
          {!mask.sourcePreset && pageCount > 1 && <button className="sign-apply" type="button"
            onClick={() => onChange({ ...mask, selection: `1-${pageCount}` })}>Toutes les pages</button>}
          <details>
            <summary>Ajuster la position et la taille</summary>
            <p className="muted">Position des bords en pourcentage, depuis le coin supérieur gauche.</p>
            <div className="page-mask-edges">
              {edges.map(([edge, label]) => (
                <label key={edge}>
                  {label}
                  <input type="range" min={0} max={100} step={.1} value={mask.bounds[edge] / 10}
                    aria-valuetext={`${mask.bounds[edge] / 10} %`}
                    onChange={(event) => {
                      const bounds = { ...mask.bounds, [edge]: Math.round(event.currentTarget.valueAsNumber * 10) };
                      if (bounds.left < bounds.right && bounds.top < bounds.bottom) onChange({ ...mask, bounds });
                    }} />
                </label>
              ))}
            </div>
          </details>
          <button className="sign-apply" type="button" aria-label={`Supprimer la zone ${index + 1}`}
            onClick={() => onRemove(mask.id)}>Supprimer la zone</button>
        </fieldset>
      ))}
    </fieldset>
  );
}

export function PageMaskOverlay({ bounds, draft = false }: { readonly bounds: PageMaskBounds; readonly draft?: boolean }) {
  return (
    <span className={draft ? "page-mask-overlay is-draft" : "page-mask-overlay"} aria-hidden="true" style={{
      left: `${bounds.left * 100 / pageMaskScale}%`,
      top: `${bounds.top * 100 / pageMaskScale}%`,
      width: `${(bounds.right - bounds.left) * 100 / pageMaskScale}%`,
      height: `${(bounds.bottom - bounds.top) * 100 / pageMaskScale}%`,
    }} />
  );
}

function getPoint(event: PointerEvent<HTMLDivElement>) {
  const page = event.currentTarget.getBoundingClientRect();
  const unit = (value: number) => Math.round(Math.max(0, Math.min(1, value)) * pageMaskScale);
  return { x: unit((event.clientX - page.left) / page.width), y: unit((event.clientY - page.top) / page.height) };
}

function getBounds(first: ReturnType<typeof getPoint>, second: ReturnType<typeof getPoint>): PageMaskBounds {
  return {
    left: Math.min(first.x, second.x),
    top: Math.min(first.y, second.y),
    right: Math.max(first.x, second.x),
    bottom: Math.max(first.y, second.y),
  };
}

interface PageMaskDrawingProps {
  readonly onSave: (bounds: PageMaskBounds) => void;
  readonly onFirstCorner?: () => void;
}

export function PageMaskDrawing({ onSave, onFirstCorner }: PageMaskDrawingProps) {
  const [draft, setDraft] = useState<PageMaskBounds | null>(null);
  const [anchor, setAnchor] = useState<ReturnType<typeof getPoint> | null>(null);
  const drag = useRef<{ id: number; point: ReturnType<typeof getPoint> } | null>(null);

  function clearDrag() {
    drag.current = null;
    setDraft(null);
  }

  return (
    <div className="page-mask-drawing" aria-hidden="true"
      onPointerDown={(event) => {
        if (event.button !== 0 || drag.current) return;
        const point = getPoint(event);
        drag.current = { id: event.pointerId, point };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const start = anchor ?? (drag.current?.id === event.pointerId ? drag.current.point : null);
        if (start) setDraft(getBounds(start, getPoint(event)));
      }}
      onPointerUp={(event) => {
        if (drag.current?.id !== event.pointerId) return;
        const point = getPoint(event);
        const bounds = getBounds(anchor ?? drag.current.point, point);
        clearDrag();
        if (bounds.right - bounds.left >= 3 && bounds.bottom - bounds.top >= 3) {
          setAnchor(null);
          onSave(bounds);
        } else if (onFirstCorner && !anchor) {
          setAnchor(point);
          onFirstCorner();
        }
      }}
      onLostPointerCapture={(event) => {
        if (drag.current?.id === event.pointerId) clearDrag();
      }}>
      {draft && <PageMaskOverlay bounds={draft} draft />}
      {anchor && <span className="page-mask-anchor" style={{
        left: `${anchor.x * 100 / pageMaskScale}%`, top: `${anchor.y * 100 / pageMaskScale}%`,
      }} />}
    </div>
  );
}
