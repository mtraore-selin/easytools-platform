import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { compressImageBatch } from "../infrastructure/compress-image-batch";
import { CompressImageBatchWorkspace } from "./CompressImageBatchWorkspace";

vi.mock("../infrastructure/compress-image-batch", async (importOriginal) => ({
  ...await importOriginal<typeof import("../infrastructure/compress-image-batch")>(),
  compressImageBatch: vi.fn(),
}));
const batch = vi.mocked(compressImageBatch);
const first = new File(["original"], "photo.png", { type: "image/png" });
const second = new File(["autre"], "logo.png", { type: "image/png" });

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("affiche les résultats et invalide le ZIP quand la sélection change", async () => {
  batch.mockResolvedValueOnce({
    blob: new Blob(["zip"], { type: "application/zip" }),
    results: [{ kind: "compressed", size: 2 }, { kind: "original" }],
  });
  const revoke = vi.spyOn(URL, "revokeObjectURL");
  render(<CompressImageBatchWorkspace />);
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText("Choisir des images"), [first, second]);
  await user.click(screen.getByRole("radio", { name: "Forte" }));
  await user.click(screen.getByRole("button", { name: "Compresser les images" }));
  expect(await screen.findByRole("link", { name: "Télécharger le ZIP" })).toHaveAttribute("download", "images-compressees.zip");
  expect(screen.getByText(/Original conservé/)).toBeVisible();
  expect(batch).toHaveBeenCalledWith([first, second], "strong", expect.any(AbortSignal), expect.any(Function));
  await user.click(screen.getByRole("button", { name: "Retirer logo.png" }));
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
  expect(revoke).toHaveBeenCalledWith("blob:easytools-test");
});

it("annule sans vider la sélection", async () => {
  batch.mockImplementationOnce((_files, _mode, signal) =>
    new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true })));
  render(<CompressImageBatchWorkspace />);
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText("Choisir des images"), [first, second]);
  const compress = screen.getByRole("button", { name: "Compresser les images" });
  await user.click(compress);
  await user.click(screen.getByRole("button", { name: "Annuler" }));
  expect(await screen.findByText("Compression annulée.")).toBeVisible();
  expect(compress).toBeEnabled();
  expect(screen.getByText("logo.png")).toBeVisible();
});
