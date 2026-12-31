import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const core = dirname(require.resolve("@ffmpeg/core"));
const worker = dirname(fileURLToPath(import.meta.resolve("@ffmpeg/ffmpeg/worker")));
const speech = dirname(require.resolve("espeak-ng"));
const assets = new URL("../public/media/ffmpeg/", import.meta.url);
const speechAssets = new URL("../public/speech/runtime/", import.meta.url);
await Promise.all([mkdir(assets, { recursive: true }), mkdir(speechAssets, { recursive: true })]);
await Promise.all([
  ...["ffmpeg-core.js", "ffmpeg-core.wasm"].map((name) =>
    copyFile(join(core, "../esm", name), new URL(name, assets))),
  ...["worker.js", "classes.js", "const.js", "errors.js", "utils.js"].map((name) =>
    copyFile(join(worker, name), new URL(name, assets))),
  ...["espeak-ng.js", "espeak-ng.wasm"].map((name) =>
    copyFile(join(speech, name), new URL(name, speechAssets))),
]);
