import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { identifyRasterFormat } from "../domain/raster-format";
import { decodeRasterImage, encodeCanvasImage, getMaxBorderThickness } from "../infrastructure/raster-image";
import { BorderImageWorkspace } from "./BorderImageWorkspace";

vi.mock("../domain/raster-format", async (importOriginal) => ({
  ...await importOriginal<typeof import("../domain/raster-format")>(),
  identifyRasterFormat: vi.fn(),
}));
vi.mock("../infrastructure/raster-image", async (importOriginal) => ({
  ...await importOriginal<typeof import("../infrastructure/raster-image")>(),
  decodeRasterImage: vi.fn(),
  encodeCanvasImage: vi.fn(),
}));

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("borne l’épaisseur selon la surface et les dimensions de sortie", () => {
  expect(getMaxBorderThickness(2000, 2000)).toBe(1000);
  expect(getMaxBorderThickness(4000, 4000)).toBe(0);
  expect(getMaxBorderThickness(8190, 100)).toBe(1);
});

it("applique les réglages, permet une relance et invalide le PNG si la bordure change", async () => {
  const file = new File(["photo"], "photo.png", { type: "image/png" });
  const bitmap = { width: 120, height: 80, close: vi.fn() } as unknown as ImageBitmap;
  vi.mocked(identifyRasterFormat).mockResolvedValue("png");
  vi.mocked(decodeRasterImage).mockResolvedValue(bitmap);
  vi.mocked(encodeCanvasImage).mockRejectedValueOnce(new Error("Export impossible."))
    .mockResolvedValueOnce({ blob: new Blob([], { type: "image/png" }), width: 132, height: 92 });
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:bordure");
  const revoke = vi.spyOn(URL, "revokeObjectURL");
  const drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    return {
      canvas: this, clearRect: vi.fn(), save: vi.fn(), scale: vi.fn(), restore: vi.fn(), fillRect: vi.fn(), drawImage,
    } as unknown as CanvasRenderingContext2D;
  });
  render(<BorderImageWorkspace />);
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText("Choisir une image"), file);
  const thickness = await screen.findByRole("slider", { name: "Épaisseur" });
  fireEvent.change(thickness, { target: { value: "6" } });
  fireEvent.change(screen.getByLabelText("Couleur"), { target: { value: "#2468ac" } });
  expect(screen.getByText("132 × 92 px")).toBeVisible();
  expect(drawImage).toHaveBeenLastCalledWith(bitmap, 6, 6, 120, 80);
  const prepare = screen.getByRole("button", { name: "Préparer le PNG" });
  await user.click(prepare);
  expect(await screen.findByRole("alert")).toHaveTextContent("Export impossible.");
  await user.click(prepare);
  expect(await screen.findByRole("link", { name: "Télécharger le PNG" })).toHaveAttribute("download", "photo-bordure.png");
  expect(encodeCanvasImage).toHaveBeenLastCalledWith(bitmap, 132, 92, "png", {
    alpha: true, border: { thickness: 6, color: "#2468ac" },
  }, expect.any(AbortSignal));
  fireEvent.change(thickness, { target: { value: "0" } });
  expect(revoke).toHaveBeenCalledWith("blob:bordure");
  expect(screen.getByRole("button", { name: "Préparer le PNG" })).toBeDisabled();
});
