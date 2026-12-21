import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const root = dirname(require.resolve("libheif-js/package.json"));
const assets = new URL("../public/heic/libheif/1.23.7/", import.meta.url);
await mkdir(assets, { recursive: true });
await Promise.all([
  ...["libheif.js", "libheif.wasm", "LICENSE"].map((name) =>
    copyFile(join(root, "libheif-wasm", name), new URL(name, assets))),
  copyFile(join(root, "LICENSE"), new URL("LICENSE-libheif-js", assets)),
]);
