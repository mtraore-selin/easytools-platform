// Emscripten imports this only when it detects a Node.js process.
export function createRequire(): never {
  throw new Error("Le moteur PDF doit s’exécuter dans le navigateur.");
}
