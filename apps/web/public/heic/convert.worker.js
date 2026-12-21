/* global importScripts, libheif */
importScripts("/heic/libheif/1.23.7/libheif.js");

const unreadable = "Impossible de lire ce HEIC. Il est peut-être endommagé ou incompatible.";

self.addEventListener("message", async ({ data: { file, maxEdge, maxPixels, sizeError } }) => {
  try {
    const { HeifDecoder } = await libheif({
      locateFile: (name) => `/heic/libheif/1.23.7/${name}`,
    });
    const decoder = new HeifDecoder();
    const images = decoder.decode(new Uint8Array(await file.arrayBuffer()));
    const image = images.find((entry) => entry.is_primary()) ?? images[0];
    if (!image) throw new Error(unreadable);

    const width = image.get_width();
    const height = image.get_height();
    if (width <= 0 || height <= 0) throw new Error(unreadable);
    if (width > maxEdge || height > maxEdge || width * height > maxPixels) throw new Error(sizeError);

    const pixels = new ImageData(width, height);
    await new Promise((resolve, reject) => {
      image.display(pixels, (result) => {
        if (result) resolve();
        else reject(new Error(unreadable));
      });
    });

    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Impossible de convertir l’image dans ce navigateur.");
    context.putImageData(pixels, 0, 0);
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: .92 });
    if (blob.type !== "image/jpeg") throw new Error("Impossible de créer le JPG.");
    self.postMessage({ blob, width, height });
  } catch (reason) {
    const message = reason instanceof Error ? reason.message : "";
    self.postMessage({ error: message === sizeError || message.startsWith("Impossible") ? message : unreadable });
  }
}, { once: true });

// The caller terminates this single-use worker on completion or cancellation.
self.addEventListener("unhandledrejection", (event) => {
  event.preventDefault();
  self.postMessage({ error: unreadable });
});
