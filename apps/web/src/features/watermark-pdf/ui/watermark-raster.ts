interface WatermarkRaster {
  readonly canvas: HTMLCanvasElement;
  readonly width: number;
  readonly height: number;
  readonly url: string;
}

const font = "750 110px system-ui, sans-serif";

export function createWatermarkRaster(text: string, angle: number): WatermarkRaster | null {
  const label = text.trim();
  if (!label) return null;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return null;

  context.font = font;
  context.textAlign = "center";
  const metrics = context.measureText(label);
  const inkWidth = metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight;
  const inkHeight = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
  if (inkWidth <= 0 || inkHeight <= 0) return null;
  const radians = (angle * Math.PI) / 180;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));
  const width = cos * inkWidth + sin * inkHeight + 20;
  const height = sin * inkWidth + cos * inkHeight + 20;
  const scale = Math.min(1, 1000 / Math.max(width, height));
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  context.translate(canvas.width / 2, canvas.height / 2);
  context.scale(scale, scale);
  context.rotate(radians);
  context.font = font;
  context.textAlign = "center";
  context.fillStyle = "#182b51";
  context.fillText(
    label,
    (metrics.actualBoundingBoxLeft - metrics.actualBoundingBoxRight) / 2,
    (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2,
  );
  return { canvas, width: canvas.width, height: canvas.height, url: canvas.toDataURL("image/png") };
}

export async function encodeWatermark(raster: WatermarkRaster): Promise<ArrayBuffer> {
  const blob = await new Promise<Blob | null>((resolve) => raster.canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Impossible de préparer l’image du filigrane.");
  return blob.arrayBuffer();
}
