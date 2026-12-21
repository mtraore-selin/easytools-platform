import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { inspectResizeImage, resizeImage } from "../infrastructure/resize-image";
import { ResizeImageWorkspace } from "./ResizeImageWorkspace";

vi.mock("../infrastructure/resize-image", () => ({ inspectResizeImage: vi.fn(), resizeImage: vi.fn() }));
const file = new File(["image"], "photo.png", { type: "image/png" });
const source = { file, format: "png", width: 640, height: 400 } as const;

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("lie les dimensions, propose le résultat et révoque son URL lorsque les dimensions changent", async () => {
  vi.mocked(inspectResizeImage).mockResolvedValue(source);
  vi.mocked(resizeImage).mockResolvedValue({
    blob: new Blob([], { type: "image/png" }), name: "photo-320x200.png", width: 320, height: 200,
  });
  const revoke = vi.spyOn(URL, "revokeObjectURL");
  render(<ResizeImageWorkspace />);
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText("Choisir une image"), file);
  const width = await screen.findByLabelText("Largeur (px)");
  const height = screen.getByLabelText("Hauteur (px)");
  const action = screen.getByRole("button", { name: "Redimensionner l’image" });
  expect(action).toBeDisabled();
  fireEvent.change(width, { target: { value: "320" } });
  expect(height).toHaveValue("200");
  await user.click(action);
  expect(await screen.findByRole("link", { name: "Télécharger l’image redimensionnée" }))
    .toHaveAttribute("download", "photo-320x200.png");
  expect(resizeImage).toHaveBeenCalledWith(source, { width: 320, height: 200 }, expect.any(AbortSignal));
  fireEvent.change(height, { target: { value: "100" } });
  expect(width).toHaveValue("160");
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
  expect(revoke).toHaveBeenCalledWith("blob:easytools-test");
});

it("refuse plusieurs fichiers et permet de remplacer un fichier illisible", async () => {
  vi.mocked(inspectResizeImage).mockRejectedValueOnce(new Error("Image illisible."));
  render(<ResizeImageWorkspace />);
  const zone = screen.getByText("Déposez une image ici").parentElement!;
  fireEvent.drop(zone, { dataTransfer: { files: [file, file] } });
  expect(screen.getByRole("alert")).toHaveTextContent("une seule image");
  await userEvent.setup().upload(screen.getByLabelText("Choisir une image"), file);
  expect(await screen.findByRole("alert")).toHaveTextContent("Image illisible.");
  expect(screen.getByLabelText("Choisir une image")).toBeEnabled();
});
