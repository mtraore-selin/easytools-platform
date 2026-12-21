import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { identifyRasterFormat } from "../domain/raster-format";
import { decodeRasterImage, encodeCanvasImage } from "../infrastructure/raster-image";
import { CropImageWorkspace } from "./CropImageWorkspace";

vi.mock("../domain/raster-format", async (importOriginal) => ({
  ...await importOriginal<typeof import("../domain/raster-format")>(),
  identifyRasterFormat: vi.fn(),
}));
vi.mock("../infrastructure/raster-image", () => ({
  decodeRasterImage: vi.fn(),
  encodeCanvasImage: vi.fn(),
}));

const file = new File(["image"], "photo.png", { type: "image/png" });
const decoded = { width: 120, height: 80, close: vi.fn() } as unknown as ImageBitmap;
const cropped = { close: vi.fn() } as unknown as ImageBitmap;

beforeEach(() => {
  vi.mocked(identifyRasterFormat).mockResolvedValue("png");
  vi.mocked(decodeRasterImage).mockResolvedValue(decoded);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(cropped));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

it("borne les champs numériques à l’image et nettoie l’export au remplacement du fichier", async () => {
  vi.mocked(encodeCanvasImage).mockResolvedValue({ blob: new Blob([], { type: "image/png" }), width: 10, height: 80 });
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:zone");
  const revoke = vi.spyOn(URL, "revokeObjectURL");
  render(<CropImageWorkspace />);
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText("Choisir une image"), file);
  await screen.findByRole("img", { name: "Image à recadrer" });
  const offset = screen.getByRole("spinbutton", { name: "Depuis la gauche" });
  await user.clear(offset);
  await user.type(offset, "110{Enter}");
  expect(screen.getByRole("spinbutton", { name: "Largeur" })).toHaveValue(10);
  await user.click(screen.getByRole("button", { name: "Recadrer l’image" }));
  expect(await screen.findByRole("link", { name: "Télécharger le PNG recadré" })).toHaveAttribute("href", "blob:zone");
  expect(createImageBitmap).toHaveBeenCalledWith(decoded, 110, 0, 10, 80);
  expect(cropped.close).toHaveBeenCalledOnce();
  await user.upload(screen.getByLabelText("Changer d’image"), new File(["suite"], "suite.png", { type: "image/png" }));
  expect(revoke).toHaveBeenCalledWith("blob:zone");
  expect(decoded.close).toHaveBeenCalled();
  expect(await screen.findByRole("button", { name: "Recadrer l’image" })).toBeDisabled();
});

it("signale une image illisible et permet de réessayer avec une autre image", async () => {
  vi.mocked(decodeRasterImage).mockRejectedValueOnce(new Error("Image illisible."));
  render(<CropImageWorkspace />);
  const user = userEvent.setup();
  fireEvent.drop(screen.getByText("Déposez une image ici").parentElement!, { dataTransfer: { files: [file, file] } });
  expect(screen.getByRole("alert")).toHaveTextContent("une seule image");
  await user.upload(screen.getByLabelText("Choisir une image"), file);
  expect(await screen.findByRole("alert")).toHaveTextContent("Image illisible.");
  await user.upload(screen.getByLabelText("Changer d’image"), new File(["autre"], "autre.png", { type: "image/png" }));
  expect(await screen.findByRole("img", { name: "Image à recadrer" })).toBeVisible();
  expect(screen.queryByRole("alert")).toBeNull();
});
