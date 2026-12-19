export interface PageMaskBounds {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface PageMask {
  readonly bounds: PageMaskBounds;
  readonly pages: readonly number[];
}

// Coordinates use thousandths of the visible page, measured from its top left.
export const pageMaskScale = 1000;
export const maxPageMasks = 150;

export function isValidPageMask({ left, top, right, bottom }: PageMaskBounds): boolean {
  return [left, top, right, bottom].every((value) => Number.isInteger(value) && value >= 0 && value <= pageMaskScale)
    && right > left && bottom > top;
}
