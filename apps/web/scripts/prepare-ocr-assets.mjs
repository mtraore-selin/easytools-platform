import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const tesseractPackage = require.resolve("tesseract.js/package.json");
const tesseract = dirname(tesseractPackage);
const core = dirname(createRequire(tesseractPackage).resolve("tesseract.js-core/package.json"));
const assets = new URL("../public/ocr/v7/", import.meta.url);
await mkdir(assets, { recursive: true });

const files = [
  [join(tesseract, "dist/worker.min.js"), "worker.min.js"],
  [join(tesseract, "dist/worker.min.js.LICENSE.txt"), "worker.min.js.LICENSE.txt"],
  [join(tesseract, "LICENSE.md"), "Tesseract-LICENSE.md"],
  [join(core, "LICENSE"), "Tesseract-core-LICENSE.txt"],
  ...["tesseract-core-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js",
    "tesseract-core-relaxedsimd-lstm.wasm.js"].map((name) => [join(core, name), name]),
  ...["eng", "fra"].map((language) => [
    require.resolve(`@tesseract.js-data/${language}/4.0.0_best_int/${language}.traineddata.gz`),
    `${language}.traineddata.gz`,
  ]),
];
await Promise.all(files.map(([source, name]) => copyFile(source, new URL(name, assets))));
