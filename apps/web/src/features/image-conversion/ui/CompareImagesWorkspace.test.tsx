import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { prepareRasterPreview } from "../infrastructure/prepare-raster-preview";
import { CompareImagesWorkspace } from "./CompareImagesWorkspace";

vi.mock("../infrastructure/prepare-raster-preview", () => ({ prepareRasterPreview: vi.fn() }));
const prepare = vi.mocked(prepareRasterPreview);
const pixels = { width: 120, height: 80, data: new Uint8ClampedArray(120 * 80 * 4) } as ImageData;
const original = new File(["image"], "originale.png", { type: "image/png" });
const modified = new File(["image"], "retouchee.png", { type: "image/png" });

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    putImageData: vi.fn(),
  } as unknown as CanvasRenderingContext2D);
});

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("affiche une première image seule puis règle la proportion des deux aperçus", async () => {
  prepare.mockResolvedValue(pixels);
  render(<CompareImagesWorkspace />);
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText("Image originale"), original);
  expect(await screen.findByRole("img", { name: "Aperçu de l’image originale" })).toBeVisible();
  expect(screen.getByText("Ajoutez l’autre image pour les comparer.")).toBeVisible();
  await user.upload(screen.getByLabelText("Image retouchée"), modified);
  const range = await screen.findByRole("slider", { name: "Séparateur de comparaison" });
  fireEvent.change(range, { target: { value: "80" } });
  expect(range).toHaveAttribute("aria-valuetext", "80 % originale, 20 % retouchée");
  expect(screen.getByRole("img", { name: "Aperçu de l’image originale" }).parentElement).toHaveStyle("clip-path: inset(0 20% 0 0)");
});

it("isole l’erreur à un fichier et ignore un aperçu remplacé en cours de chargement", async () => {
  let settle: (data: ImageData) => void = () => undefined;
  prepare.mockImplementationOnce(() => new Promise((resolve) => { settle = resolve; }))
    .mockRejectedValueOnce(new Error("Image illisible.")).mockResolvedValueOnce(pixels);
  render(<CompareImagesWorkspace />);
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText("Image originale"), original);
  expect(screen.getByRole("status")).toHaveTextContent("Chargement");
  await user.upload(screen.getByLabelText("Changer l’image originale"), modified);
  expect(prepare.mock.calls[0][1].aborted).toBe(true);
  expect(await screen.findByRole("alert")).toHaveTextContent("Image illisible.");
  await act(async () => { settle(pixels); });
  expect(screen.queryByRole("img", { name: "Aperçu de l’image originale" })).not.toBeInTheDocument();
  await user.upload(screen.getByLabelText("Image retouchée"), modified);
  expect(await screen.findByRole("img", { name: "Aperçu de l’image retouchée" })).toBeVisible();
  expect(screen.getByRole("alert")).toHaveTextContent("Image illisible.");
});
