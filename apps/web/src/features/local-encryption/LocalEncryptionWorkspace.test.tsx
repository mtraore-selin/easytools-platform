import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { LocalEncryptionWorkspace } from "./LocalEncryptionWorkspace";

vi.mock("./encrypted-data", () => ({
  encryptData: vi.fn(async () => new Blob(["encrypted"])),
  decryptData: vi.fn(async () => ({ blob: new Blob(["données"]), text: "données", name: "texte.txt" })),
  generateEncryptionKey: () => "0".repeat(64),
  maxDataBytes: 1024,
  maxEncryptedBytes: 1100,
}));

it("génère et masque une clé, chiffre le texte puis réinitialise le formulaire au changement d’opération", async () => {
  render(<LocalEncryptionWorkspace />);
  expect(screen.getByRole("button", { name: /^Chiffrer$/ })).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Type de secret"), { target: { value: "key" } });
  fireEvent.click(screen.getByRole("button", { name: "Générer une clé" }));
  const key = screen.getByLabelText("Clé hexadécimale");
  expect(key).toHaveValue("0".repeat(64));
  fireEvent.click(screen.getByRole("button", { name: "Masquer le secret" }));
  expect(key).toHaveAttribute("type", "password");
  fireEvent.change(screen.getByLabelText("Texte à chiffrer"), { target: { value: "données" } });
  fireEvent.click(screen.getByRole("button", { name: /^Chiffrer$/ }));
  expect(await screen.findByRole("button", { name: "Télécharger le fichier chiffré" })).toBeEnabled();
  expect(screen.getByRole("status")).toHaveTextContent("Fichier chiffré prêt à télécharger");
  fireEvent.change(screen.getByLabelText("Opération"), { target: { value: "decrypt" } });
  expect(screen.getByLabelText("Phrase secrète ou clé")).toHaveValue("");
  expect(screen.queryByRole("button", { name: "Télécharger le fichier chiffré" })).toBeNull();
  expect(screen.getByRole("button", { name: /^Déchiffrer$/ })).toBeDisabled();
});
