export const watermarkPositions = [
  { value: "bottom-right", label: "En bas à droite" },
  { value: "bottom-left", label: "En bas à gauche" },
  { value: "center", label: "Au centre" },
  { value: "top-right", label: "En haut à droite" },
  { value: "top-left", label: "En haut à gauche" },
] as const;

export interface ImageWatermark {
  readonly text: string;
  readonly position: typeof watermarkPositions[number]["value"];
  readonly opacity: number;
}

export function drawImageWatermark(context: CanvasRenderingContext2D, width: number, height: number, watermark: ImageWatermark) {
  const { text, position, opacity } = watermark;
  const margin = Math.min(width, height) * .045;
  const fontSize = Math.max(1, Math.min(width, height) * .09);
  const centered = position === "center";
  const left = position.endsWith("left");
  const top = position.startsWith("top");
  const x = centered ? width / 2 : left ? margin : width - margin;
  const y = centered ? height / 2 : top ? margin + fontSize / 2 : height - margin - fontSize / 2;
  const maxWidth = width - 2 * margin;

  context.save();
  context.globalAlpha = opacity / 100;
  context.font = `700 ${fontSize}px system-ui, sans-serif`;
  context.textAlign = centered ? "center" : left ? "left" : "right";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.lineWidth = fontSize * .12;
  context.strokeStyle = "#101b35";
  context.fillStyle = "#fff";
  context.strokeText(text, x, y, maxWidth);
  context.fillText(text, x, y, maxWidth);
  context.restore();
}
