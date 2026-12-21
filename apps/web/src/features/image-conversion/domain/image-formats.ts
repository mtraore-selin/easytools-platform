export type ImageFormat = "jpg" | "png" | "heic";

export const imageFormats = {
  jpg: { label: "JPG", mime: "image/jpeg", accept: ".jpg,.jpeg,image/jpeg", extension: /\.(jpg|jpeg)$/i },
  png: { label: "PNG", mime: "image/png", accept: ".png,image/png", extension: /\.png$/i },
  heic: { label: "HEIC", mime: "image/heic", accept: ".heic,.heif,image/heic,image/heif", extension: /\.(heic|heif)$/i },
} as const;
