import createPhonemizer from "./runtime/piper_phonemize.mjs";
import { env, InferenceSession, Tensor } from "../background-removal/runtime/ort.wasm.min.mjs";

const runtime = new URL("./runtime/", self.location.href);
const voices = new Map([
  ["fr-fr", "fr_FR-siwis-medium"],
  ["en-us", "en_US-ljspeech-medium"],
]);
env.wasm.numThreads = 1;
env.wasm.wasmPaths = new URL("../background-removal/runtime/", self.location.href).href;

function splitText(text, language) {
  const segmenter = new Intl.Segmenter(language, { granularity: "sentence" });
  return text.trim().split(/\n\s*\n/u).flatMap((paragraph) => {
    const sentences = Array.from(segmenter.segment(paragraph), ({ segment }) => segment.trim()).filter(Boolean);
    return sentences.flatMap((sentence) => sentence.match(/.{1,300}(?:\s|$)|.{1,300}/gsu) ?? []);
  });
}

function encodeWave(segments, sampleRate) {
  const pause = Math.round(sampleRate * 0.18);
  const sampleCount = segments.reduce((count, segment) => count + segment.length, 0)
    + (segments.length - 1) * pause;
  const waveform = new Uint8Array(44 + sampleCount * 2);
  const header = new DataView(waveform.buffer);
  const ascii = new TextEncoder();
  waveform.set(ascii.encode("RIFF"), 0);
  header.setUint32(4, waveform.length - 8, true);
  waveform.set(ascii.encode("WAVEfmt "), 8);
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true);
  header.setUint16(22, 1, true);
  header.setUint32(24, sampleRate, true);
  header.setUint32(28, sampleRate * 2, true);
  header.setUint16(32, 2, true);
  header.setUint16(34, 16, true);
  waveform.set(ascii.encode("data"), 36);
  header.setUint32(40, sampleCount * 2, true);
  let offset = 44;
  for (const segment of segments) {
    for (const value of segment) {
      header.setInt16(offset, Math.round(Math.max(-1, Math.min(1, value)) * 32767), true);
      offset += 2;
    }
    offset += pause * 2;
  }
  return waveform;
}

self.onmessage = async ({ data: { text, language } }) => {
  let session;
  let ready = false;
  try {
    const voice = voices.get(language);
    if (!voice || typeof text !== "string" || !text.trim() || text.length > 5000) {
      throw new Error("Invalid speech input");
    }
    const model = new URL(`${voice}.onnx`, runtime);
    const phonemes = [];
    const [config, phonemizer] = await Promise.all([
      fetch(`${model.href}.json`).then((response) => {
        if (!response.ok) throw new Error("Cannot load voice configuration");
        return response.json();
      }),
      createPhonemizer({
        locateFile: (name) => new URL(name, runtime).href,
        print: (line) => phonemes.push(JSON.parse(line).phoneme_ids),
      }),
    ]);
    phonemizer.callMain([
      "-l", config.espeak.voice, "--espeak_data", "/espeak-ng-data",
      "--input", JSON.stringify(splitText(text, language).map((part) => ({ text: part }))),
    ]);
    if (!phonemes.length) throw new Error("No phonemes produced");
    session = await InferenceSession.create(model.href, { executionProviders: ["wasm"] });
    ready = true;
    self.postMessage({ ready });
    const { noise_scale, length_scale, noise_w } = config.inference;
    const scales = new Tensor("float32", [noise_scale, length_scale, noise_w]);
    const segments = [];
    for (const ids of phonemes) {
      const values = BigInt64Array.from(ids, (id) => BigInt(id));
      const { output } = await session.run({
        input: new Tensor("int64", values, [1, values.length]),
        input_lengths: new Tensor("int64", [BigInt(values.length)]),
        scales,
      });
      if (!(output.data instanceof Float32Array) || !output.data.length) throw new Error("No speech produced");
      segments.push(output.data);
    }
    const waveform = encodeWave(segments, config.audio.sample_rate);
    self.postMessage({ waveform }, [waveform.buffer]);
  } catch {
    self.postMessage({ error: ready
      ? "Impossible de générer l’audio avec ce texte."
      : "Impossible de préparer la voix. Rechargez la page et réessayez dans un navigateur récent." });
  } finally {
    await session?.release();
  }
};
