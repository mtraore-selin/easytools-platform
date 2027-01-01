import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PDFDocument } from "pdf-lib";
import { afterEach, expect, it, vi } from "vitest";
import { downloadBlob } from "../pdf-shared/download-blob";
import { BusinessCardWorkspace } from "./BusinessCardWorkspace";

vi.mock("../pdf-shared/download-blob", () => ({ downloadBlob: vi.fn() }));

afterEach(() => vi.restoreAllMocks());

it("génère un aperçu personnalisé et exporte un PDF à la taille de la carte", async () => {
  const fillText = vi.fn();
  const context = {
    setTransform: vi.fn(), fillRect: vi.fn(), fillText, measureText: () => ({ width: 800 }),
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as CanvasRenderingContext2D);
  const bytes = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aOSsAAAAASUVORK5CYII="), (char) => char.charCodeAt(0));
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback) => {
    callback(new Blob([bytes], { type: "image/png" }));
  });

  render(<BusinessCardWorkspace />);
  const download = screen.getByRole("button", { name: "Télécharger le PDF" });
  expect(download).toBeDisabled();
  expect(fillText).toHaveBeenCalledWith("Camille Laurent", 65, 189);
  fireEvent.change(screen.getByLabelText("Nom complet"), { target: { value: "Zoé Évrard" } });
  fireEvent.change(screen.getByLabelText("Adresse e-mail"), { target: { value: "zoe@example.com" } });
  const navy = screen.getByRole("radio", { name: "Bleu nuit" });
  const ivory = screen.getByRole("radio", { name: "Ivoire" });
  expect(navy).toBeChecked();
  fireEvent.click(ivory);
  expect(ivory).toBeChecked();
  expect(navy).not.toBeChecked();
  expect(fillText).toHaveBeenCalledWith("Zoé Évrard", 65, 189);
  expect(fillText).toHaveBeenCalledWith("zoe@example.com", 65, 357);
  fireEvent.click(download);
  await waitFor(() => expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), "carte-de-visite.pdf"));
  const [blob] = vi.mocked(downloadBlob).mock.calls[0];
  const pdf = await PDFDocument.load(await blob.arrayBuffer());
  expect(pdf.getPageCount()).toBe(1);
  expect(pdf.getPage(0).getWidth() * 25.4 / 72).toBeCloseTo(85);
  expect(pdf.getPage(0).getHeight() * 25.4 / 72).toBeCloseTo(55);
  expect(screen.getByRole("status")).toHaveTextContent("Votre carte est prête.");

  fireEvent.click(screen.getByRole("button", { name: "Télécharger le PNG" }));
  await waitFor(() => expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), "carte-de-visite.png"));
});
