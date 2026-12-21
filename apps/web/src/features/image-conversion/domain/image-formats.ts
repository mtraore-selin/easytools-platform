export const imageFormats = {
  jpg: { label: "JPG", mime: "image/jpeg", accept: ".jpg,.jpeg,image/jpeg", extension: /\.(jpg|jpeg)$/i },
  png: { label: "PNG", mime: "image/png", accept: ".png,image/png", extension: /\.png$/i },
  heic: { label: "HEIC", mime: "image/heic", accept: ".heic,.heif,image/heic,image/heif", extension: /\.(heic|heif)$/i },
  webp: { label: "WebP", mime: "image/webp", accept: ".webp,image/webp", extension: /\.webp$/i },
  svg: { label: "SVG", mime: "image/svg+xml", accept: ".svg,image/svg+xml", extension: /\.svg$/i },
} as const;

export type ImageFormat = keyof typeof imageFormats;

export const imageTargets = {
  jpg: "png",
  png: "jpg",
  heic: "jpg",
  webp: "png",
  svg: "png",
} as const satisfies Record<ImageFormat, "jpg" | "png">;
