export const pageNumberPositions = [
  "bottom-center", "bottom-left", "bottom-right", "top-center", "top-left", "top-right",
] as const;
export type PageNumberPosition = typeof pageNumberPositions[number];

export const maxStartingNumber = 9999;

export function isValidStartingNumber(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= maxStartingNumber;
}

export function getPageNumberLayout(view: { width: number; height: number }, position: PageNumberPosition) {
  const size = Math.min(12, view.width * .05, view.height * .1);
  const align = position.endsWith("left") ? 0 : position.endsWith("right") ? 1 : .5;
  const x = view.width * (.06 + align * .88);
  const y = position.startsWith("top") ? view.height * .06 + size * .72 : view.height * .94;
  return { size, align, x, y };
}
