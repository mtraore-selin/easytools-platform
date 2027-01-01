import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { mediaTools } from "@easytools/tool-manifest";
import { expect, it, vi } from "vitest";
import { MediaWorkspace } from "./MediaWorkspace";
import { convertMedia } from "./convert-media";

vi.mock("./convert-media", () => ({ convertMedia: vi.fn() }));

it("valide l’entrée, affiche le fichier converti et permet de changer de fichier", async () => {
  vi.mocked(convertMedia).mockImplementationOnce(async (_file, _tool, _signal, onProgress) => {
    onProgress(50);
    return new Blob(["mp3"]);
  });
  render(<MediaWorkspace tool={mediaTools.find(({ slug }) => slug === "wav-en-mp3")!} />);
  const action = screen.getByRole("button", { name: "Convertir en MP3" });
  const input = screen.getByLabelText("Choisir un fichier");
  expect(action).toBeDisabled();
  fireEvent.change(input, { target: { files: [new File(["x"], "notes.txt")] } });
  expect(screen.getByRole("alert")).toHaveTextContent("WAV");
  fireEvent.change(input, { target: { files: [new File(["wav"], "essai.WAV")] } });
  fireEvent.click(action);
  expect(await screen.findByRole("link", { name: "Télécharger le MP3" })).toHaveAttribute("download", "essai.mp3");
  expect(screen.getByRole("status")).toHaveTextContent("est prêt");
  fireEvent.change(screen.getByLabelText("Changer de fichier"), { target: { files: [new File(["wav"], "autre.wav")] } });
  expect(screen.queryByRole("link", { name: "Télécharger le MP3" })).toBeNull();
});

it("annule une conversion en cours", async () => {
  vi.mocked(convertMedia).mockClear();
  vi.mocked(convertMedia).mockImplementationOnce((_file, _tool, signal) =>
    new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true })));
  render(<MediaWorkspace tool={mediaTools.find(({ output }) => output === "gif")!} />);
  fireEvent.change(screen.getByLabelText("Choisir un fichier"), { target: { files: [new File(["mp4"], "essai.mp4")] } });
  fireEvent.click(screen.getByRole("button", { name: "Convertir en GIF" }));
  await waitFor(() => expect(convertMedia).toHaveBeenCalled());
  fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("annulée"));
});
