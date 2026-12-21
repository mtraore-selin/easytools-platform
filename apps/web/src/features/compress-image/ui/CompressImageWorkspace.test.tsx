import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { compressImage } from "../infrastructure/compress-image";
import { CompressImageWorkspace } from "./CompressImageWorkspace";

vi.mock("../infrastructure/compress-image", () => ({ compressImage: vi.fn(), compressImageAccept: ".png" }));
const compress = vi.mocked(compressImage);
const file = new File(["original"], "logo.png", { type: "image/png" });

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("affiche le gain, propose le résultat et réinitialise l’export au changement de niveau", async () => {
  const revoke = vi.spyOn(URL, "revokeObjectURL");
  compress.mockResolvedValueOnce({
    blob: new Blob(["new"], { type: "image/webp" }),
    label: "WebP", name: "logo-compresse.webp", width: 12, height: 10,
  }).mockResolvedValueOnce(null);
  render(<CompressImageWorkspace />);
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText("Choisir une image"), file);
  await user.click(screen.getByRole("button", { name: "Compresser l’image" }));
  expect(await screen.findByRole("link", { name: "Télécharger l’image compressée" }))
    .toHaveAttribute("download", "logo-compresse.webp");
  expect(screen.getByRole("heading", { name: "62,5 % de réduction" })).toBeVisible();
  await user.click(screen.getByRole("radio", { name: "Forte" }));
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
  expect(revoke).toHaveBeenCalledWith("blob:easytools-test");
  await user.click(screen.getByRole("button", { name: "Compresser l’image" }));
  expect(await screen.findByText("Aucun gain de taille. Conservez votre image d’origine.")).toBeVisible();
  expect(compress).toHaveBeenLastCalledWith(file, "strong", expect.any(AbortSignal));
});

it("refuse plusieurs images et permet de corriger un fichier illisible", async () => {
  compress.mockRejectedValue(new Error("Image illisible."));
  render(<CompressImageWorkspace />);
  const zone = screen.getByText("Déposez une image ici").parentElement!;
  fireEvent.drop(zone, { dataTransfer: { files: [file, file] } });
  expect(screen.getByRole("alert")).toHaveTextContent("une seule image");
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText("Choisir une image"), file);
  await user.click(screen.getByRole("button", { name: "Compresser l’image" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Image illisible.");
  expect(screen.getByLabelText("Changer d’image")).toBeEnabled();
});
