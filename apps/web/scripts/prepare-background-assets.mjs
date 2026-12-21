import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const distribution = dirname(require.resolve("onnxruntime-web/wasm"));
const assets = new URL("../public/background-removal/runtime/", import.meta.url);
await mkdir(assets, { recursive: true });

await Promise.all(["ort.wasm.min.mjs", "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"].map((name) =>
  copyFile(join(distribution, name), new URL(name, assets))));
