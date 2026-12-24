import { adjustColors, type ColorSettings } from "./adjust-colors";
import { enhancePixels, type EnhancementSettings } from "./enhance-pixels";
import { grayscalePixels } from "./grayscale-pixels";

export type RasterEdit = { readonly kind: "enhance"; readonly settings: EnhancementSettings }
  | { readonly kind: "colors"; readonly settings: ColorSettings }
  | { readonly kind: "grayscale" };

export function applyRasterEdit(pixels: ImageData, edit: RasterEdit): void {
  switch (edit.kind) {
    case "enhance":
      enhancePixels(pixels.data, pixels.width, pixels.height, edit.settings);
      break;
    case "colors":
      adjustColors(pixels.data, edit.settings);
      break;
    case "grayscale":
      grayscalePixels(pixels.data);
      break;
  }
}
