import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { identifyRasterFormat } from "../domain/raster-format";
import { decodeRasterImage, encodeCanvasImage } from "../infrastructure/raster-image";
import { OrientImageWorkspace } from "./OrientImageWorkspace";

vi.mock("../domain/raster-format", async (importOriginal) => ({
  ...await importOriginal<typeof import("../domain/raster-format")>(),
  identifyRasterFormat: vi.fn(),
}));
vi.mock("../infrastructure/raster-image", () => ({
  decodeRasterImage: vi.fn(),
  encodeCanvasImage: vi.fn(),
}));

const file = new File(["photo"], "photo.png", { type: "image/png" });
const bitmap = { width: 120, height: 80, close: vi.fn() } as unknown as ImageBitmap;

beforeEach(() => {
  vi.mocked(identifyRasterFormat).mockResolvedValue("png");
  vi.mocked(decodeRasterImage).mockResolvedValue(bitmap);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    return {
      canvas: this, clearRect: vi.fn(), save: vi.fn(), translate: vi.fn(),
      scale: vi.fn(), rotate: vi.fn(), drawImage: vi.fn(), restore: vi.fn(),
    } as unknown as CanvasRenderingContext2D;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

it("combine les rotations et les miroirs dans l’ordre choisi, puis libère le téléchargement", async () => {
  vi.mocked(encodeCanvasImage).mockResolvedValue({ blob: new Blob([], { type: "image/png" }), width: 80, height: 120 });
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:photo");
  const revoke = vi.spyOn(URL, "revokeObjectURL");
  render(<OrientImageWorkspace />);
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText("Choisir une image"), file);
  await screen.findByRole("img", { name: "Image orientée" });
  await user.click(screen.getByRole("button", { name: "Retourner horizontalement" }));
  await user.click(screen.getByRole("button", { name: "Pivoter à droite" }));
  expect(screen.getByRole("status")).toHaveTextContent("80 × 120 px");
  await user.click(screen.getByRole("button", { name: "Préparer le téléchargement" }));
  expect(await screen.findByRole("link", { name: "Télécharger l’image" })).toHaveAttribute("download", "photo-orientee.png");
  expect(encodeCanvasImage).toHaveBeenCalledWith(bitmap, 80, 120, "png", {
    alpha: true, quality: .92, orientation: { turns: 1, flipHorizontal: false, flipVertical: true },
  }, expect.any(AbortSignal));
  await user.click(screen.getByRole("button", { name: "Réinitialiser" }));
  expect(revoke).toHaveBeenCalledWith("blob:photo");
  expect(screen.getByRole("status")).toHaveTextContent("120 × 80 px");
  expect(screen.getByRole("button", { name: "Préparer le téléchargement" })).toBeDisabled();
});

it("permet de remplacer une image illisible et de réessayer après une erreur d’export", async () => {
  vi.mocked(decodeRasterImage).mockRejectedValueOnce(new Error("Image illisible."));
  vi.mocked(encodeCanvasImage).mockRejectedValueOnce(new Error("Export impossible."));
  const view = render(<OrientImageWorkspace />);
  const user = userEvent.setup();
  fireEvent.drop(screen.getByText("Déposez une image ici").parentElement!, { dataTransfer: { files: [file, file] } });
  expect(screen.getByRole("alert")).toHaveTextContent("une seule image");
  await user.upload(screen.getByLabelText("Choisir une image"), file);
  expect(await screen.findByRole("alert")).toHaveTextContent("Image illisible.");
  await user.upload(screen.getByLabelText("Changer d’image"), new File(["autre"], "autre.png", { type: "image/png" }));
  await screen.findByRole("img", { name: "Image orientée" });
  await user.click(screen.getByRole("button", { name: "Pivoter à gauche" }));
  await user.click(screen.getByRole("button", { name: "Retourner verticalement" }));
  await user.click(screen.getByRole("button", { name: "Préparer le téléchargement" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Export impossible.");
  expect(screen.getByRole("button", { name: "Préparer le téléchargement" })).toBeEnabled();
  view.unmount();
  expect(bitmap.close).toHaveBeenCalled();
});
