export type ImageFormat = "jpg" | "png";

export const imageFormats = {
  jpg: { label: "JPG", mime: "image/jpeg", accept: ".jpg,.jpeg,image/jpeg", extension: /\.(jpg|jpeg)$/i },
  png: { label: "PNG", mime: "image/png", accept: ".png,image/png", extension: /\.png$/i },
} as const;
