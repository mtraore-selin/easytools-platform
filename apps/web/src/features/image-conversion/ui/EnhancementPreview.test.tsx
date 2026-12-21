import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { prepareEnhancementPreview } from "../infrastructure/prepare-enhancement-preview";
import { EnhancementPreview } from "./EnhancementPreview";

vi.mock("../infrastructure/prepare-enhancement-preview", () => ({ prepareEnhancementPreview: vi.fn() }));
const prepare = vi.mocked(prepareEnhancementPreview);
const file = new File(["image"], "photo.png", { type: "image/png" });

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("redessine les pixels aux nouveaux réglages et restaure l’original à la demande", async () => {
  const original = { width: 1, height: 1, data: Uint8ClampedArray.of(64, 64, 64, 255) } as ImageData;
  const putImageData = vi.fn();
  const createImageData = vi.fn(() => ({ ...original, data: new Uint8ClampedArray(4) }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    putImageData, createImageData,
  } as unknown as CanvasRenderingContext2D);
  prepare.mockResolvedValue(original);

  const { rerender } = render(<EnhancementPreview file={file} settings={{ sharpness: 0, contrast: 0 }} />);
  expect(await screen.findByRole("img", { name: "Image améliorée" })).toBeVisible();
  rerender(<EnhancementPreview file={file} settings={{ sharpness: 0, contrast: 100 }} />);
  await waitFor(() => {
    const lastPaint = putImageData.mock.lastCall?.[0] as ImageData | undefined;
    expect(lastPaint?.data[0]).toBe(32);
  });
  fireEvent.click(screen.getByRole("button", { name: "Avant" }));
  expect(screen.getByRole("img", { name: "Image originale" })).toBeVisible();
  expect(putImageData).toHaveBeenLastCalledWith(original, 0, 0);
  expect(prepare).toHaveBeenCalledOnce();
});

it("annule la préparation d’un aperçu obsolète", async () => {
  prepare.mockImplementationOnce(() => new Promise(() => {})).mockRejectedValueOnce(new Error("Image illisible."));
  const settings = { sharpness: 35, contrast: 15 };
  const { rerender } = render(<EnhancementPreview file={file} settings={settings} />);
  const oldSignal = prepare.mock.calls[0][1];
  rerender(<EnhancementPreview file={new File(["bad"], "corrompue.png")} settings={settings} />);
  expect(oldSignal.aborted).toBe(true);
  expect(await screen.findByRole("alert")).toHaveTextContent("Image illisible.");
});
