import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SpeechWorkspace } from "./SpeechWorkspace";

afterEach(() => vi.unstubAllGlobals());

it("démarre la synthèse dans un worker puis propose l’écoute et le téléchargement", () => {
  const worker = { postMessage: vi.fn(), terminate: vi.fn(), onmessage: vi.fn<(event: MessageEvent) => void>() };
  vi.stubGlobal("Worker", class { constructor() { return worker; } });
  render(<SpeechWorkspace />);
  const action = screen.getByRole("button", { name: "Générer le WAV" });
  expect(action).toBeDisabled();
  fireEvent.change(screen.getByRole("combobox", { name: "Langue" }), { target: { value: "en-us" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Texte à lire" }), { target: { value: "Hello" } });
  fireEvent.click(action);
  expect(worker.postMessage).toHaveBeenCalledWith({ text: "Hello", language: "en-us" });
  expect(screen.getByRole("status")).toHaveTextContent("Chargement de la voix");
  act(() => worker.onmessage(new MessageEvent("message", { data: { ready: true } })));
  expect(screen.getByRole("status")).toHaveTextContent("Synthèse vocale en cours");
  expect(worker.terminate).not.toHaveBeenCalled();
  act(() => worker.onmessage(new MessageEvent("message", { data: { waveform: new Uint8Array([1, 2]) } })));
  expect(screen.getByRole("link", { name: "Télécharger le WAV" })).toHaveAttribute("download", "lecture.wav");
  expect(worker.terminate).toHaveBeenCalled();
  fireEvent.click(action);
  fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
  expect(action).toBeEnabled();
});
