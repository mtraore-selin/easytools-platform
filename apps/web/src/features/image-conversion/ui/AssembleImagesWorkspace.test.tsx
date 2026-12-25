import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { decodeCollageImage, encodeCollage } from "../infrastructure/image-collage";
import { AssembleImagesWorkspace } from "./AssembleImagesWorkspace";

vi.mock("../infrastructure/image-collage", async (importOriginal) => ({
  ...await importOriginal<typeof import("../infrastructure/image-collage")>(),
  decodeCollageImage: vi.fn(),
  encodeCollage: vi.fn(),
}));

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("recalcule le montage et libère l’export et le bitmap après remplacement", async () => {
  const first = { width: 120, height: 80, close: vi.fn() } as unknown as ImageBitmap;
  const second = { width: 100, height: 140, close: vi.fn() } as unknown as ImageBitmap;
  const replacement = { width: 80, height: 50, close: vi.fn() } as unknown as ImageBitmap;
  vi.mocked(decodeCollageImage).mockResolvedValueOnce(first).mockResolvedValueOnce(second).mockResolvedValueOnce(replacement);
  vi.mocked(encodeCollage).mockRejectedValueOnce(new Error("Export impossible."))
    .mockResolvedValueOnce(new Blob([], { type: "image/png" }));
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:montage");
  const revoke = vi.spyOn(URL, "revokeObjectURL");
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    return {
      canvas: this, clearRect: vi.fn(), save: vi.fn(), scale: vi.fn(), restore: vi.fn(), drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D;
  });
  const photo = new File(["image"], "photo.png", { type: "image/png" });
  render(<AssembleImagesWorkspace />);
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText("Image 1"), photo);
  expect(await screen.findByText("Ajoutez l’autre image pour voir le montage.")).toBeVisible();
  await user.upload(screen.getByLabelText("Image 2"), photo);
  await user.click(await screen.findByRole("button", { name: "Vertical" }));
  await user.click(screen.getByRole("button", { name: "Inverser l’ordre" }));
  const prepare = screen.getByRole("button", { name: "Préparer le PNG" });
  await user.click(prepare);
  expect(await screen.findByRole("alert")).toHaveTextContent("Export impossible.");
  await user.click(prepare);
  expect(await screen.findByRole("link", { name: "Télécharger le PNG" })).toHaveAttribute("href", "blob:montage");
  expect(encodeCollage).toHaveBeenLastCalledWith([second, first], expect.objectContaining({ outputWidth: 120, outputHeight: 220 }),
    expect.any(AbortSignal));
  await user.upload(screen.getByLabelText("Changer l’image 1"), new File(["nouvelle"], "nouvelle.png", { type: "image/png" }));
  expect(await screen.findByText("100 × 190 px")).toBeVisible();
  expect(revoke).toHaveBeenCalledWith("blob:montage");
  expect(first.close).toHaveBeenCalledOnce();
  expect(second.close).not.toHaveBeenCalled();
});
