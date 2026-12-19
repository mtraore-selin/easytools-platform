export const watermarkPositions = ["center", "top-left", "top-right", "bottom-left", "bottom-right"] as const;
export type WatermarkPosition = typeof watermarkPositions[number];

interface Size {
  readonly width: number;
  readonly height: number;
}

export function getWatermarkBox(view: Size, image: Size, position: WatermarkPosition) {
  const aspect = (image.height / image.width) * (view.width / view.height);
  const width = Math.min(.64, .36 / aspect);
  const height = width * aspect;
  const margin = .06;
  const x = position === "center" ? (1 - width) / 2
    : position.endsWith("left") ? margin : 1 - margin - width;
  const y = position === "center" ? (1 - height) / 2
    : position.startsWith("top") ? margin : 1 - margin - height;
  return { x, y, width, height };
}
