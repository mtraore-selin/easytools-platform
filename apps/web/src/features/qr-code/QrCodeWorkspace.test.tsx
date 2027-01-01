import { fireEvent, render, screen } from "@testing-library/react";
import { toDataURL } from "qrcode";
import { expect, it, vi } from "vitest";
import { QrCodeWorkspace } from "./QrCodeWorkspace";

vi.mock("qrcode", () => ({ toDataURL: vi.fn() }));

it("encode le contenu exact et retire l’ancien PNG dès que le texte change", async () => {
  const url = "data:image/png;base64,eA==";
  vi.mocked(toDataURL).mockImplementationOnce(async () => url).mockImplementationOnce(async () => {
    throw new Error("encoding failed");
  });
  render(<QrCodeWorkspace />);
  const input = screen.getByLabelText("Lien ou texte");
  const generate = screen.getByRole("button", { name: "Générer le QR code" });
  expect(generate).toBeDisabled();
  fireEvent.change(input, { target: { value: "  Café\nhttps://example.com  " } });
  fireEvent.click(generate);
  expect(await screen.findByRole("link", { name: "Télécharger le PNG" })).toHaveAttribute("download", "qr-code.png");
  expect(screen.getByRole("img", { name: "QR code généré" })).toHaveAttribute("src", url);
  expect(toDataURL).toHaveBeenCalledWith("  Café\nhttps://example.com  ", {
    type: "image/png", width: 1024, margin: 4, errorCorrectionLevel: "M",
  });
  fireEvent.change(input, { target: { value: "é".repeat(513) } });
  expect(screen.queryByRole("link", { name: "Télécharger le PNG" })).toBeNull();
  fireEvent.click(generate);
  expect(screen.getByRole("alert")).toHaveTextContent("1 Ko");
  fireEvent.change(input, { target: { value: "Autre texte" } });
  fireEvent.click(generate);
  expect(await screen.findByRole("alert")).toHaveTextContent("Impossible de créer le QR code");
});
