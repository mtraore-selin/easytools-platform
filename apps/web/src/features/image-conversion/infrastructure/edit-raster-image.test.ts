import { afterEach, expect, it, vi } from "vitest";
import { decodeRasterImage } from "./raster-image";
import { defaultEnhancement } from "../domain/enhance-pixels";
import type { RasterEdit } from "../domain/raster-edit";
import { editRasterImage } from "./edit-raster-image";

vi.mock("./raster-image", () => ({
  assertSize: vi.fn(),
  decodeRasterImage: vi.fn(),
}));

const file = new File([Uint8Array.of(255, 216)], "photo.jpg");
const enhancement: RasterEdit = { kind: "enhance", settings: defaultEnhancement };

function installWorker() {
  const close = vi.fn();
  const bitmap = { width: 120, height: 80, close };
  const worker = new EventTarget();
  const terminate = vi.fn();
  const postMessage = vi.fn();
  vi.stubGlobal("Worker", vi.fn(function () { return Object.assign(worker, { terminate, postMessage }); }));
  vi.mocked(decodeRasterImage).mockResolvedValue(bitmap);
  return { bitmap, close, worker, terminate, postMessage };
}

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("transfère le bitmap et termine le worker à la réception du résultat", async () => {
  const { bitmap, close, worker, terminate, postMessage } = installWorker();
  const result = editRasterImage(file, enhancement, new AbortController().signal);
  await vi.waitFor(() => expect(postMessage).toHaveBeenCalledWith(
    { bitmap, format: "jpg", edit: enhancement }, [bitmap],
  ));
  const blob = new Blob([], { type: "image/jpeg" });
  worker.dispatchEvent(new MessageEvent("message", { data: { type: "complete", blob, width: 120, height: 80 } }));
  await expect(result).resolves.toMatchObject({ blob, name: "photo-amelioree.jpg", width: 120, height: 80 });
  expect(terminate).toHaveBeenCalledOnce();
  expect(close).toHaveBeenCalledOnce();
});

it("termine le worker et ferme l’image quand la retouche est annulée", async () => {
  const { close, terminate, postMessage } = installWorker();
  const controller = new AbortController();
  const result = editRasterImage(file, { kind: "grayscale" }, controller.signal);
  const assertion = expect(result).rejects.toMatchObject({ name: "AbortError" });
  await vi.waitFor(() => expect(postMessage).toHaveBeenCalledOnce());
  controller.abort();
  await assertion;
  expect(terminate).toHaveBeenCalledOnce();
  expect(close).toHaveBeenCalledOnce();
});
