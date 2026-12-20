import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { downloadBlob } from "../../pdf-shared/download-blob";
import { protectPdfInWorker } from "../infrastructure/protect-pdf-in-worker";
import { ProtectPdfWorkspace } from "./ProtectPdfWorkspace";

vi.mock("../../pdf-shared/download-blob", () => ({ downloadBlob: vi.fn() }));
vi.mock("../infrastructure/protect-pdf-in-worker", () => ({ protectPdfInWorker: vi.fn() }));

const engine = vi.mocked(protectPdfInWorker);
const file = new File(["%PDF-"], "notes.pdf", { type: "application/pdf" });

async function setPasswords(user: ReturnType<typeof userEvent.setup>, password: string, confirmation = password) {
  await user.type(screen.getByLabelText("Mot de passe", { exact: true }), password);
  await user.type(screen.getByLabelText("Confirmer le mot de passe"), confirmation);
}

describe("ProtectPdfWorkspace", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    engine.mockResolvedValue(new ArrayBuffer(16));
  });

  it("vérifie la confirmation et efface les mots de passe après le téléchargement", async () => {
    const user = userEvent.setup();
    render(<ProtectPdfWorkspace />);
    const button = screen.getByRole("button", { name: "Protéger et télécharger le PDF" });
    expect(button).toBeDisabled();
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), file);
    await setPasswords(user, "Accès lecture 2026", "différent");
    await user.click(button);
    expect(screen.getByRole("alert")).toHaveTextContent("Les deux mots de passe doivent être identiques.");
    expect(engine).not.toHaveBeenCalled();
    const confirmation = screen.getByLabelText("Confirmer le mot de passe");
    await user.clear(confirmation);
    await user.type(confirmation, "Accès lecture 2026");
    await user.click(screen.getByRole("checkbox", { name: "Afficher les mots de passe" }));
    expect(confirmation).toHaveAttribute("type", "text");
    await user.click(button);
    expect(engine).toHaveBeenCalledWith(file, "Accès lecture 2026", expect.any(AbortSignal));
    expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), "notes-protege.pdf");
    expect(confirmation).toHaveValue("");
    expect(confirmation).toHaveAttribute("type", "password");
  });

  it("annule une opération et permet de refaire une tentative", async () => {
    const user = userEvent.setup();
    engine.mockImplementationOnce((_file, _password, signal) => new Promise((_resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    })).mockRejectedValueOnce(new Error("PDF déjà chiffré."));
    render(<ProtectPdfWorkspace />);
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), file);
    await setPasswords(user, "Protection locale");
    await user.click(screen.getByRole("button", { name: "Protéger et télécharger le PDF" }));
    await user.click(screen.getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Protection annulée."));
    await setPasswords(user, "Protection locale");
    await user.click(screen.getByRole("button", { name: "Protéger et télécharger le PDF" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("PDF déjà chiffré.");
    expect(downloadBlob).not.toHaveBeenCalled();
  });

  it("refuse plusieurs fichiers déposés ensemble", () => {
    render(<ProtectPdfWorkspace />);
    fireEvent.drop(screen.getByText("Déposez un fichier ici").parentElement!, {
      dataTransfer: { files: [file, file] },
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Choisissez un seul PDF à la fois.");
  });
});
