export interface ImageBorder {
  readonly thickness: number;
  readonly color: string;
}

export function drawBorderedImage(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  width: number,
  height: number,
  { thickness, color }: ImageBorder,
) {
  const innerWidth = width - 2 * thickness;
  const innerHeight = height - 2 * thickness;
  context.fillStyle = color;
  context.fillRect(0, 0, width, thickness);
  context.fillRect(0, height - thickness, width, thickness);
  context.fillRect(0, thickness, thickness, innerHeight);
  context.fillRect(width - thickness, thickness, thickness, innerHeight);
  context.drawImage(image, thickness, thickness, innerWidth, innerHeight);
}
