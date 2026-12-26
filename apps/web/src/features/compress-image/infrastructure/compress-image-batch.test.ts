import { unzipSync } from "fflate";
import { afterEach, expect, it, vi } from "vitest";
import { getBatchSelectionError } from "../../image-batch/infrastructure/process-image-batch";
import { compressImageBatch } from "./compress-image-batch";
import { compressImage } from "./compress-image";

vi.mock("./compress-image", () => ({ compressImage: vi.fn() }));
const compress = vi.mocked(compressImage);

afterEach(() => vi.resetAllMocks());

it("crée un ZIP avec les versions plus légères et les originaux conservés malgré un fichier illisible", async () => {
  const files = [
    new File(["photo de départ"], "photo.png"),
    new File(["original"], "../photo.png"),
    new File(["invalide"], "erreur.png"),
  ];
  compress.mockResolvedValueOnce({
    blob: new Blob(["webp"]), name: "photo-compresse.webp", label: "WebP", width: 10, height: 10,
  }).mockResolvedValueOnce(null).mockRejectedValueOnce(new Error("Image illisible."));
  const signal = new AbortController().signal;
  const onProgress = vi.fn();
  const result = await compressImageBatch(files, "strong", signal, onProgress);
  expect(result.results).toEqual([
    { kind: "compressed", size: 4 }, { kind: "original" }, { kind: "error", message: "Image illisible." },
  ]);
  expect(compress.mock.calls).toEqual(files.map((file) => [file, "strong", signal]));
  expect(onProgress.mock.calls).toEqual([[1], [2], [3]]);
  const zip = unzipSync(new Uint8Array(await result.blob!.arrayBuffer()));
  expect(Object.keys(zip)).toEqual(["01-photo-compresse.webp", "02-.._photo.png"]);
  expect(new TextDecoder().decode(zip["02-.._photo.png"])).toBe("original");
});

it("interrompt le lot sans fabriquer d’archive quand l’utilisateur annule", async () => {
  const controller = new AbortController();
  const file = new File(["photo"], "photo.png");
  compress.mockImplementationOnce(async () => {
    controller.abort();
    return null;
  });
  const progress = vi.fn();
  await expect(compressImageBatch([file, file], "standard", controller.signal, progress)).rejects.toMatchObject({ name: "AbortError" });
  expect(compress).toHaveBeenCalledOnce();
  expect(progress).not.toHaveBeenCalled();
});

it("applique les limites du lot avant le traitement", () => {
  const file = new File(["photo"], "photo.png");
  const large = Object.defineProperty(new File([], "grande.png"), "size", { value: 25 * 1024 * 1024 });
  const oversized = Object.defineProperty(new File([], "trop-grande.png"), "size", { value: 25 * 1024 * 1024 + 1 });
  expect(getBatchSelectionError([])).toMatch(/au moins/);
  expect(getBatchSelectionError(Array.from({ length: 21 }, () => file))).toMatch(/20 images/);
  expect(getBatchSelectionError([oversized])).toMatch(/25 Mo/);
  expect(getBatchSelectionError([large, large, file])).toMatch(/50 Mo/);
  expect(getBatchSelectionError([large, large])).toBeUndefined();
});
