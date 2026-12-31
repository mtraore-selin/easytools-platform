import { createHash, randomUUID } from "node:crypto";
import { copyFile, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const bundle = dirname(require.resolve("@diffusionstudio/piper-wasm/build/piper_phonemize.js"));
const directory = new URL("../public/speech/runtime/", import.meta.url);
const revision = "8d2c956a41f53fda9e69322732b123196795ab29";
const upstream = `https://huggingface.co/rhasspy/piper-voices/resolve/${revision}`;
const voices = {
  "fr/fr_FR/siwis/medium/fr_FR-siwis-medium": [
    "b1d946fd68d0347155fa59bce0a018924abbef3c1561181db45ca463d83963ef",
    "3b3efdbcdcae930c40d8255527170ec5c87bf05e510b67f53d75fd028df40f43",
  ],
  "en/en_US/ljspeech/medium/en_US-ljspeech-medium": [
    "6f52a751e2349abe7a76735eb09dc1875298c77ea2342ffd2fef79ff81b87f22",
    "141d612cc0a95ed7efc1ca936b845c2364967f2e9217c5dbfcf69fc4d6c65860",
  ],
};
const digest = (data) => createHash("sha256").update(data).digest("hex");

async function prepareModel(path, expected) {
  const name = path.split("/").at(-1);
  const destination = new URL(name, directory);
  const cached = await readFile(destination).catch((error) => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  if (cached && digest(cached) === expected) return;

  const response = await fetch(`${upstream}/${path}`, { signal: AbortSignal.timeout(180_000) });
  if (!response.ok) throw new Error(`Cannot fetch Piper model ${name} (HTTP ${response.status})`);
  const data = Buffer.from(await response.arrayBuffer());
  if (digest(data) !== expected) throw new Error(`Piper checksum mismatch for ${name}`);

  const temporary = new URL(`${name}.${randomUUID()}.tmp`, directory);
  try {
    await writeFile(temporary, data);
    await rename(temporary, destination);
  } finally {
    await rm(temporary, { force: true });
  }
}

await mkdir(directory, { recursive: true });
const phonemizer = await readFile(join(bundle, "piper_phonemize.js"), "utf8");
await Promise.all([
  writeFile(new URL("piper_phonemize.mjs", directory), `${phonemizer}\nexport default createPiperPhonemize;\n`),
  ...["piper_phonemize.wasm", "piper_phonemize.data"].map((name) =>
    copyFile(join(bundle, name), new URL(name, directory))),
  ...Object.entries(voices).flatMap(([path, [model, config]]) => [
    prepareModel(`${path}.onnx`, model),
    prepareModel(`${path}.onnx.json`, config),
  ]),
]);
