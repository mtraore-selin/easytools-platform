import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";

const release = "build_wasm_46ebb6216a5c1fe63dd1dc885831d1a8cef2dc86_31802832436_1";
const upstream = `https://github.com/TeXlyre/texlyre-busytex-build/releases/download/${release}`;
const hashes = {
  "busytex.js": "875b87795162cb26b15bd93cffa2e8739bcb900d623ab904029b39402508a1a4",
  "busytex.wasm": "8d1988fc58cd1611c3cbd6bd986c3e607e5ff44f1d94252207ff7aae4cee72e0",
  "busytex_biber.js": "e1a3ff55a120e392d3a7ef27f1bff1978c7a9d5978999296e39e1cfeac01d923",
  "busytex_pipeline.js": "4855e8fec24e8df952e1080d902791752bcdf283f4fae15811c371dd3ba3389e",
  "busytex_worker.js": "80eca56a2eb015bdfbebff26e539dd793407b73b6c1cd351170e6fdb6e17c39a",
  "texlive-basic.data": "ccb35d98d77cbaf988e1481f8538709f72166196785cf6b8785eabe6c8fb2993",
  "texlive-basic.js": "d4abc2e93a1ae33099107c6ad8a61813978cd44036a95697db2f2365a393c283",
};
const directory = new URL("../public/latex/busytex/", import.meta.url);
const digest = (data) => createHash("sha256").update(data).digest("hex");

await mkdir(directory, { recursive: true });
await Promise.all(Object.entries(hashes).map(async ([name, expected]) => {
  const destination = new URL(name, directory);
  const cached = await readFile(destination).catch((error) => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  if (cached && digest(cached) === expected) return;

  const response = await fetch(`${upstream}/${name}`, { signal: AbortSignal.timeout(180_000) });
  if (!response.ok) throw new Error(`Cannot fetch BusyTeX asset ${name} (HTTP ${response.status})`);
  const data = Buffer.from(await response.arrayBuffer());
  if (digest(data) !== expected) throw new Error(`BusyTeX checksum mismatch for ${name}`);
  const temporary = new URL(`${name}.${randomUUID()}.tmp`, directory);
  try {
    await writeFile(temporary, data);
    await rename(temporary, destination);
  } finally {
    await rm(temporary, { force: true });
  }
}));
