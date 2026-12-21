import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { removeImageBackground } from "../infrastructure/remove-image-background";
import { RemoveImageBackgroundWorkspace } from "./RemoveImageBackgroundWorkspace";

vi.mock("../infrastructure/remove-image-background", () => ({ removeImageBackground: vi.fn() }));
const file = new File(["image"], "photo.png", { type: "image/png" });
const remove = vi.mocked(removeImageBackground);

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("affiche l’aperçu et le téléchargement puis révoque l’URL quand le fichier change", async () => {
  remove.mockImplementationOnce(async (_file, _signal, onProcessing) => {
    onProcessing();
    return { blob: new Blob([], { type: "image/png" }), name: "photo-sans-fond.png", width: 120, height: 80 };
  });
  const revoke = vi.spyOn(URL, "revokeObjectURL");
  render(<RemoveImageBackgroundWorkspace />);
  const user = userEvent.setup();
  const action = screen.getByRole("button", { name: "Supprimer l’arrière-plan" });
  expect(action).toBeDisabled();
  await user.upload(screen.getByLabelText("Choisir une image"), file);
  await user.click(action);
  expect(await screen.findByRole("link", { name: "Télécharger le PNG transparent" }))
    .toHaveAttribute("download", "photo-sans-fond.png");
  expect(screen.getByText("120 × 80 px · PNG")).toBeVisible();
  await user.upload(screen.getByLabelText("Changer d’image"), file);
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
  expect(revoke).toHaveBeenCalledWith("blob:easytools-test");
});

it("refuse plusieurs fichiers et permet de réessayer après une erreur", async () => {
  remove.mockRejectedValue(new Error("Image illisible."));
  render(<RemoveImageBackgroundWorkspace />);
  const zone = screen.getByText("Déposez une image ici").parentElement!;
  fireEvent.drop(zone, { dataTransfer: { files: [file, file] } });
  expect(screen.getByRole("alert")).toHaveTextContent("une seule image");
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText("Choisir une image"), file);
  await user.click(screen.getByRole("button", { name: "Supprimer l’arrière-plan" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Image illisible.");
  expect(screen.getByLabelText("Changer d’image")).toBeEnabled();
});

it("annule le détourage et conserve le fichier sélectionné", async () => {
  remove.mockImplementation((_file, signal) =>
    new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true })));
  render(<RemoveImageBackgroundWorkspace />);
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText("Choisir une image"), file);
  const action = screen.getByRole("button", { name: "Supprimer l’arrière-plan" });
  await user.click(action);
  await user.click(screen.getByRole("button", { name: "Annuler" }));
  expect(await screen.findByText("Détourage annulé.")).toBeVisible();
  expect(action).toBeEnabled();
});
