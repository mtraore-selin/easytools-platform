"use client";

import { type PointerEvent, useEffect, useRef, useState } from "react";

export interface SignatureImage {
  readonly blob: Blob;
  readonly width: number;
  readonly height: number;
}

async function captureInk(source: HTMLCanvasElement): Promise<SignatureImage> {
  const { width, height } = source;
  const pixels = source.getContext("2d")?.getImageData(0, 0, width, height).data;
  if (!pixels) throw new Error("Impossible de lire la signature.");
  let left = width;
  let right = -1;
  let top = height;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!pixels[(y * width + x) * 4 + 3]) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < left) throw new Error("Ajoutez une signature.");
  const result = document.createElement("canvas");
  result.width = right - left + 9;
  result.height = bottom - top + 9;
  const context = result.getContext("2d");
  if (!context) throw new Error("Impossible de préparer la signature.");
  context.drawImage(source, 4 - left, 4 - top);
  const blob = await new Promise<Blob | null>((resolve) => result.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Impossible de créer l’image de la signature.");
  return { blob, width: result.width, height: result.height };
}

function typedSignature(name: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 140;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Impossible de préparer la signature.");
  context.fillStyle = "#182b51";
  context.font = "italic 78px Georgia, serif";
  context.textBaseline = "middle";
  context.direction = "ltr";
  context.fillText(name, 16, 70, 868);
  return canvas;
}

export function SignatureEditor({ onApply, disabled }: {
  readonly onApply: (image: SignatureImage) => void;
  readonly disabled: boolean;
}) {
  const [mode, setMode] = useState<"draw" | "type">("draw");
  const [name, setName] = useState("");
  const [drawn, setDrawn] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const stroke = useRef<{ id: number; x: number; y: number } | null>(null);
  const mounted = useRef(false);
  const locked = disabled || capturing;

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  function draw(event: PointerEvent<HTMLCanvasElement>, first: boolean): void {
    const pad = event.currentTarget;
    const previous = stroke.current;
    if (locked || (first ? previous !== null || event.button !== 0 : previous?.id !== event.pointerId)) return;
    const context = pad.getContext("2d");
    if (!context) return;
    const rect = pad.getBoundingClientRect();
    const x = (event.clientX - rect.left) * pad.width / rect.width;
    const y = (event.clientY - rect.top) * pad.height / rect.height;
    context.strokeStyle = context.fillStyle = "#182b51";
    context.lineWidth = 4;
    context.lineCap = "round";
    context.beginPath();
    if (first) {
      pad.setPointerCapture(event.pointerId);
      context.arc(x, y, 2, 0, Math.PI * 2);
      context.fill();
      setDrawn(true);
    } else if (previous) {
      context.moveTo(previous.x, previous.y);
      context.lineTo(x, y);
      context.stroke();
    }
    stroke.current = { id: event.pointerId, x, y };
  }

  async function apply(): Promise<void> {
    setCapturing(true);
    setError("");
    try {
      const source = mode === "type" ? typedSignature(name.trim()) : canvas.current;
      if (source) {
        const image = await captureInk(source);
        if (mounted.current) onApply(image);
      }
    } catch (reason) {
      if (mounted.current) setError(reason instanceof Error ? reason.message : "Impossible de préparer la signature.");
    } finally {
      if (mounted.current) setCapturing(false);
    }
  }

  return (
    <section className="sign-editor" aria-labelledby="sign-editor-title">
      <h3 id="sign-editor-title">Votre signature</h3>
      <div className="sign-options" role="group" aria-label="Mode de signature">
        <button type="button" aria-pressed={mode === "draw"} disabled={locked} onClick={() => setMode("draw")}>Dessiner</button>
        <button type="button" aria-pressed={mode === "type"} disabled={locked} onClick={() => {
          setMode("type");
          nameInput.current?.focus();
        }}>Saisir au clavier</button>
      </div>
      <div hidden={mode !== "draw"}>
        <canvas className="sign-pad" aria-label="Zone de dessin de la signature" role="img"
          width={640} height={180} ref={canvas}
          onPointerDown={(event) => draw(event, true)} onPointerMove={(event) => draw(event, false)}
          onLostPointerCapture={(event) => {
            if (stroke.current?.id === event.pointerId) stroke.current = null;
          }} />
        <button type="button" className="text-button" disabled={!drawn || locked} onClick={() => {
          canvas.current?.getContext("2d")?.clearRect(0, 0, 640, 180);
          setDrawn(false);
        }}>Effacer le dessin</button>
      </div>
      {mode === "type" && (
        <label className="sign-name">
          Nom à afficher
          <input ref={nameInput} type="text" maxLength={80} value={name} disabled={locked}
            autoFocus autoComplete="off" placeholder="Votre prénom et votre nom"
            onChange={(event) => setName(event.currentTarget.value)} />
        </label>
      )}
      {error && <p role="alert" className="error-panel">{error}</p>}
      <button className="sign-apply" type="button"
        disabled={locked || (mode === "draw" ? !drawn : !name.trim())}
        onClick={() => void apply()}>
        Utiliser cette signature
      </button>
    </section>
  );
}
