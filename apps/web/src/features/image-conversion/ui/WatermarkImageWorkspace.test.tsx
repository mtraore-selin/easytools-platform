import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { identifyRasterFormat } from "../domain/raster-format";
import { decodeRasterImage, encodeCanvasImage } from "../infrastructure/raster-image";
import { WatermarkImageWorkspace } from "./WatermarkImageWorkspace";

vi.mock("../domain/raster-format", async (importOriginal) => ({
  ...await importOriginal<typeof import("../domain/raster-format")>(),
  identifyRasterFormat: vi.fn(),
}));
vi.mock("../infrastructure/raster-image", () => ({
  decodeRasterImage: vi.fn(),
  encodeCanvasImage: vi.fn(),
}));

const file = new File(["photo"], "photo.png", { type: "image/png" });
const bitmap = { width: 240, height: 140, close: vi.fn() } as unknown as ImageBitmap;
const previewText = vi.fn();

beforeEach(() => {
  vi.mocked(identifyRasterFormat).mockResolvedValue("png");
  vi.mocked(decodeRasterImage).mockResolvedValue(bitmap);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    return {
      canvas: this, clearRect: vi.fn(), save: vi.fn(), scale: vi.fn(), restore: vi.fn(),
      drawImage: vi.fn(), strokeText: vi.fn(), fillText: previewText,
    } as unknown as CanvasRenderingContext2D;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

it("met l’aperçu à jour et invalide le téléchargement quand le texte change", async () => {
  vi.mocked(encodeCanvasImage).mockResolvedValue({ blob: new Blob([], { type: "image/png" }), width: 240, height: 140 });
  const url = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:filigrane");
  const revoke = vi.spyOn(URL, "revokeObjectURL");
  render(<WatermarkImageWorkspace />);
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText("Choisir une image"), file);
  const input = await screen.findByRole("textbox", { name: "Texte du filigrane" });
  const button = screen.getByRole("button", { name: "Préparer le PNG" });
  expect(button).toBeDisabled();
  await user.type(input, " © Équipe ");
  await user.selectOptions(screen.getByRole("combobox", { name: "Position" }), "top-left");
  fireEvent.change(screen.getByRole("slider", { name: "Opacité" }), { target: { value: "30" } });
  expect(previewText).toHaveBeenLastCalledWith("© Équipe", expect.any(Number), expect.any(Number), expect.any(Number));
  await user.click(button);
  expect(await screen.findByRole("link", { name: "Télécharger le PNG" })).toHaveAttribute("download", "photo-filigrane.png");
  expect(encodeCanvasImage).toHaveBeenCalledWith(bitmap, 240, 140, "png", {
    alpha: true, watermark: { text: "© Équipe", opacity: 30, position: "top-left" },
  }, expect.any(AbortSignal));
  expect(url).toHaveBeenCalledOnce();
  await user.clear(input);
  expect(revoke).toHaveBeenCalledWith("blob:filigrane");
  expect(screen.getByRole("button", { name: "Préparer le PNG" })).toBeDisabled();
});

it("permet de relancer l’export après une erreur", async () => {
  vi.mocked(encodeCanvasImage).mockRejectedValueOnce(new Error("Export impossible."));
  render(<WatermarkImageWorkspace />);
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText("Choisir une image"), file);
  await user.type(await screen.findByRole("textbox", { name: "Texte du filigrane" }), "Exemple");
  const button = screen.getByRole("button", { name: "Préparer le PNG" });
  await user.click(button);
  expect(await screen.findByRole("alert")).toHaveTextContent("Export impossible.");
  expect(button).toBeEnabled();
});
