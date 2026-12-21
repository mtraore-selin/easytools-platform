import { unzipSync } from "fflate";
import { afterEach, expect, it, vi } from "vitest";
import { openPdfPreview } from "../../sign-pdf/infrastructure/pdf-preview";
import { pdfToImages } from "./pdf-to-images";

vi.mock("../../sign-pdf/infrastructure/pdf-preview", () => ({ openPdfPreview: vi.fn() }));
const file = new File(["pdf"], "rapport.PDF", { type: "application/pdf" });

function installPreview() {
  const close = vi.fn();
  const render = vi.fn(async (_page: number, canvas: HTMLCanvasElement) => {
    canvas.width = canvas.height = 120;
    return { width: 120, height: 120, convertToPdfPoint: vi.fn() };
  });
  vi.mocked(openPdfPreview).mockResolvedValue({ pageCount: 3, render, close });
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback, type) =>
    callback(new Blob(["pixels"], { type })));
  return { close, render };
}

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("crée un ZIP de toutes les pages quand la sélection est vide", async () => {
  const { close, render } = installPreview();
  const progress = vi.fn();
  const result = await pdfToImages(file, "png", "", new AbortController().signal, progress);
  expect(result).toMatchObject({ name: "rapport-pages.zip", count: 3, blob: { type: "application/zip" } });
  expect(Object.keys(unzipSync(new Uint8Array(await result.blob.arrayBuffer())))).toEqual([
    "page-001.png", "page-002.png", "page-003.png",
  ]);
  expect(progress.mock.calls).toEqual([[1, 3], [2, 3], [3, 3]]);
  expect(render.mock.calls.map(([page]) => page)).toEqual([1, 2, 3]);
  expect(render.mock.calls[0][1].width).toBe(0);
  expect(close).toHaveBeenCalledOnce();
});

it("retourne directement un JPG quand une seule page est choisie", async () => {
  const { close, render } = installPreview();
  const result = await pdfToImages(file, "jpg", "2", new AbortController().signal, vi.fn());
  expect(result).toMatchObject({ name: "rapport-page-002.jpg", count: 1, blob: { type: "image/jpeg" } });
  expect(render).toHaveBeenCalledOnce();
  expect(close).toHaveBeenCalledOnce();
});

it("ferme le PDF si une plage est invalide ou si la conversion est annulée", async () => {
  const { close, render } = installPreview();
  const controller = new AbortController();
  await expect(pdfToImages(file, "png", "4", controller.signal, vi.fn())).rejects.toThrow("entre 1 et 3");
  expect(render).not.toHaveBeenCalled();
  render.mockImplementationOnce(async () => {
    controller.abort();
    return { width: 120, height: 120, convertToPdfPoint: vi.fn() };
  });
  await expect(pdfToImages(file, "png", "", controller.signal, vi.fn())).rejects.toMatchObject({ name: "AbortError" });
  expect(close).toHaveBeenCalledTimes(2);
});
