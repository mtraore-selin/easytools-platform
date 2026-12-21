const format = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${format.format(bytes)} o`;
  if (bytes < 1024 * 1024) return `${format.format(bytes / 1024)} Ko`;
  return `${format.format(bytes / (1024 * 1024))} Mo`;
}

export function formatReduction(before: number, after: number) {
  const reduction = (1 - after / before) * 100;
  return reduction < 0.1 ? "< 0,1" : format.format(reduction);
}
