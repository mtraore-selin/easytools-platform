export interface ImageOrientation {
  readonly turns: number;
  readonly flipHorizontal: boolean;
  readonly flipVertical: boolean;
}

export const initialOrientation: ImageOrientation = { turns: 0, flipHorizontal: false, flipVertical: false };

export function rotateImage(orientation: ImageOrientation, direction: -1 | 1): ImageOrientation {
  return {
    turns: (orientation.turns + direction + 4) % 4,
    flipHorizontal: orientation.flipVertical,
    flipVertical: orientation.flipHorizontal,
  };
}

export function orientedSize(width: number, height: number, orientation: ImageOrientation) {
  return orientation.turns % 2 ? { width: height, height: width } : { width, height };
}

export function drawOrientedImage(context: CanvasRenderingContext2D, image: CanvasImageSource, orientation: ImageOrientation) {
  const { width, height } = context.canvas;
  const source = orientedSize(width, height, orientation);
  context.save();
  context.translate(width / 2, height / 2);
  context.scale(orientation.flipHorizontal ? -1 : 1, orientation.flipVertical ? -1 : 1);
  context.rotate(orientation.turns * Math.PI / 2);
  context.drawImage(image, -source.width / 2, -source.height / 2, source.width, source.height);
  context.restore();
}
