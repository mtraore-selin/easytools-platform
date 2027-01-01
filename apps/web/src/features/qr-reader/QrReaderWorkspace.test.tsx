import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { QrReaderWorkspace } from "./QrReaderWorkspace";
import { readQrCode } from "./read-qr-code";

vi.mock("./read-qr-code", () => ({ readQrCode: vi.fn() }));

it("affiche le contenu comme texte et efface le résultat lorsqu’une image échoue", async () => {
  const value = "https://example.com/qr";
  vi.mocked(readQrCode).mockResolvedValueOnce(value).mockRejectedValueOnce(new Error("Aucun QR code détecté."));
  render(<QrReaderWorkspace />);
  const file = new File(["image"], "qr.png");
  const input = screen.getByLabelText("Choisir une image");
  fireEvent.change(input, { target: { files: [file] } });
  expect(await screen.findByDisplayValue(value)).toBeVisible();
  expect(screen.queryByRole("link", { name: value })).toBeNull();
  fireEvent.change(input, { target: { files: [new File(["image"], "sans-qr.png")] } });
  expect(await screen.findByRole("alert")).toHaveTextContent("Aucun QR code");
  expect(screen.queryByDisplayValue(value)).toBeNull();
});

it("ignore le résultat d’une image remplacée pendant la lecture", async () => {
  let completeFirst: (text: string) => void = () => undefined;
  vi.mocked(readQrCode).mockImplementationOnce(() => new Promise((resolve) => { completeFirst = resolve; }))
    .mockResolvedValueOnce("Résultat récent");
  render(<QrReaderWorkspace />);
  const input = screen.getByLabelText("Choisir une image");
  fireEvent.change(input, { target: { files: [new File(["a"], "premier.png")] } });
  fireEvent.change(input, { target: { files: [new File(["b"], "second.png")] } });
  expect(await screen.findByDisplayValue("Résultat récent")).toBeVisible();
  expect(vi.mocked(readQrCode).mock.calls.at(-2)?.[1].aborted).toBe(true);
  await act(async () => completeFirst("Résultat dépassé"));
  expect(screen.queryByDisplayValue("Résultat dépassé")).toBeNull();
});
