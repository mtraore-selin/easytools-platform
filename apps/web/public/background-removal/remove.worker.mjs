import { env, InferenceSession, Tensor } from "./runtime/ort.wasm.min.mjs";

const modelSize = 320;
const pixelCount = modelSize * modelSize;
const means = [0.485, 0.456, 0.406];
const deviations = [0.229, 0.224, 0.225];

env.wasm.numThreads = 1;
env.wasm.wasmPaths = new URL("./runtime/", self.location.href).href;

function prepareInput(bitmap) {
  const canvas = new OffscreenCanvas(modelSize, modelSize);
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("Impossible de préparer l’image dans ce navigateur.");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, modelSize, modelSize);
  context.drawImage(bitmap, 0, 0, modelSize, modelSize);
  const { data } = context.getImageData(0, 0, modelSize, modelSize);
  let max = 1;
  for (let index = 0; index < data.length; index += 4) {
    max = Math.max(max, data[index], data[index + 1], data[index + 2]);
  }
  const tensor = new Float32Array(3 * pixelCount);
  for (let channel = 0; channel < 3; channel++) {
    for (let pixel = 0; pixel < pixelCount; pixel++) {
      tensor[channel * pixelCount + pixel] = (data[pixel * 4 + channel] / max - means[channel]) / deviations[channel];
    }
  }
  return new Tensor("float32", tensor, [1, 3, modelSize, modelSize]);
}

function createMask(scores) {
  if (!(scores instanceof Float32Array) || scores.length !== pixelCount) {
    throw new Error("Le modèle a produit un masque incompatible.");
  }
  let min = Infinity;
  let max = -Infinity;
  for (const score of scores) {
    min = Math.min(min, score);
    max = Math.max(max, score);
  }
  if (!Number.isFinite(max - min) || max - min < .01) {
    throw new Error("Aucun sujet distinct détecté. Essayez une image où le sujet se détache du fond.");
  }
  const canvas = new OffscreenCanvas(modelSize, modelSize);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Impossible de préparer le masque.");
  const pixels = context.createImageData(modelSize, modelSize);
  for (let pixel = 0; pixel < pixelCount; pixel++) {
    pixels.data[pixel * 4 + 3] = 255 * (scores[pixel] - min) / (max - min);
  }
  context.putImageData(pixels, 0, 0);
  return canvas;
}

self.addEventListener("message", async ({ data: bitmap }) => {
  let session;
  try {
    const url = new URL("./u2netp.onnx", self.location.href).href;
    session = await InferenceSession.create(url, { executionProviders: ["wasm"] }).catch(() => {
      throw new Error("Impossible de charger le moteur de détourage. Réessayez dans un navigateur récent.");
    });
    self.postMessage({ type: "processing" });
    const input = prepareInput(bitmap);
    const output = session.outputNames[0];
    const results = await session.run({ [session.inputNames[0]]: input }, [output]);
    const mask = createMask(results[output].data);
    const { width, height } = bitmap;
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Impossible de créer le PNG dans ce navigateur.");
    context.drawImage(bitmap, 0, 0);
    context.globalCompositeOperation = "destination-in";
    context.imageSmoothingQuality = "high";
    context.drawImage(mask, 0, 0, width, height);
    const blob = await canvas.convertToBlob({ type: "image/png" });
    self.postMessage({ type: "complete", blob, width, height });
  } catch (reason) {
    self.postMessage({
      type: "error",
      message: reason instanceof Error ? reason.message : "Impossible de supprimer l’arrière-plan.",
    });
  } finally {
    bitmap.close();
    await session?.release();
  }
}, { once: true });
