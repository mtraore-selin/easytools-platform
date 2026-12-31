import createSpeech from "./runtime/espeak-ng.js";

self.onmessage = async ({ data: { text, language } }) => {
  try {
    if (typeof text !== "string" || !text.trim() || text.length > 5000 || !["fr-fr", "en-us"].includes(language)) {
      throw new Error("Invalid speech input");
    }
    const output = "/speech.wav";
    const speech = await createSpeech({
      arguments: ["-v", language, "-b", "1", "-w", output, "--", text],
      print() {},
      printErr() {},
    });
    const waveform = speech.FS.readFile(output);
    if (waveform.length <= 44) throw new Error("Empty speech");
    self.postMessage({ waveform }, [waveform.buffer]);
  } catch {
    self.postMessage({ error: "Impossible de générer l’audio avec ce texte." });
  }
};
