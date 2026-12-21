import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { editRasterImage } from "../infrastructure/edit-raster-image";
import { ImageEditWorkspace } from "./ImageEditWorkspace";

vi.mock("../infrastructure/edit-raster-image", () => ({ editRasterImage: vi.fn() }));
const file = new File(["image"], "photo.png", { type: "image/png" });
const enhance = vi.mocked(editRasterImage);

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("applique les réglages, compare les images et révoque les deux aperçus", async () => {
  enhance.mockResolvedValue({
    blob: new Blob([], { type: "image/png" }), original: file,
    name: "photo-amelioree.png", width: 120, height: 80,
  });
  vi.spyOn(URL, "createObjectURL").mockReturnValueOnce("blob:apres").mockReturnValueOnce("blob:avant");
  const revoke = vi.spyOn(URL, "revokeObjectURL");
  render(<ImageEditWorkspace kind="enhance" />);
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText("Choisir une image"), file);
  fireEvent.change(screen.getByRole("slider", { name: "Contraste" }), { target: { value: "60" } });
  await user.click(screen.getByRole("button", { name: "Appliquer les réglages" }));
  expect(await screen.findByRole("link", { name: "Télécharger l’image améliorée" }))
    .toHaveAttribute("download", "photo-amelioree.png");
  expect(enhance).toHaveBeenCalledWith(file, { kind: "enhance", settings: { sharpness: 35, contrast: 60 } }, expect.any(AbortSignal));
  await user.click(screen.getByRole("button", { name: "Avant" }));
  expect(screen.getByRole("img", { name: "Image originale" })).toHaveAttribute("src", "blob:avant");
  await user.click(screen.getByRole("button", { name: "Après" }));
  expect(screen.getByRole("img", { name: "Image améliorée" })).toHaveAttribute("src", "blob:apres");
  await user.upload(screen.getByLabelText("Changer d’image"), file);
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
  expect(revoke).toHaveBeenCalledWith("blob:avant");
  expect(revoke).toHaveBeenCalledWith("blob:apres");
});

it("refuse plusieurs images et garde la sélection après une erreur", async () => {
  enhance.mockRejectedValue(new Error("Image illisible."));
  render(<ImageEditWorkspace kind="enhance" />);
  const zone = screen.getByText("Déposez une image ici").parentElement!;
  fireEvent.drop(zone, { dataTransfer: { files: [file, file] } });
  expect(screen.getByRole("alert")).toHaveTextContent("une seule image");
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText("Choisir une image"), file);
  await user.click(screen.getByRole("button", { name: "Appliquer les réglages" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Image illisible.");
  expect(screen.getByLabelText("Changer d’image")).toBeEnabled();
});

it("annule une retouche sans perdre l’image chargée", async () => {
  enhance.mockImplementation((_file, _settings, signal) =>
    new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true })));
  render(<ImageEditWorkspace kind="enhance" />);
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText("Choisir une image"), file);
  const action = screen.getByRole("button", { name: "Appliquer les réglages" });
  await user.click(action);
  await user.click(screen.getByRole("button", { name: "Annuler" }));
  expect(await screen.findByText("Retouche annulée.")).toBeVisible();
  expect(action).toBeEnabled();
});
