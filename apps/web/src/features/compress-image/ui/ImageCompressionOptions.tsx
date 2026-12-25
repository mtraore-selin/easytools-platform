"use client";

import { useId } from "react";
import type { ImageCompressionMode } from "../infrastructure/compress-image";

const modes = [
  { id: "standard", label: "Standard", description: "Réduit le poids en préservant davantage de détails." },
  { id: "strong", label: "Forte", description: "Privilégie un fichier plus léger. Les détails peuvent être moins nets." },
] as const;

export function ImageCompressionOptions({ mode, disabled, onChange }: {
  readonly mode: ImageCompressionMode;
  readonly disabled: boolean;
  readonly onChange: (mode: ImageCompressionMode) => void;
}) {
  const group = useId();
  return (
    <fieldset className="compression-modes" disabled={disabled}>
      <legend>Compression</legend>
      {modes.map(({ id, label, description }) => (
        <div key={id}>
          <label>
            <input type="radio" name={group} value={id} checked={mode === id}
              onChange={() => onChange(id)} aria-describedby={`${group}-${id}`} />
            {label}
          </label>
          <p id={`${group}-${id}`}>{description}</p>
        </div>
      ))}
    </fieldset>
  );
}
