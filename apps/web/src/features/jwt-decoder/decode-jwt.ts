export const maxJwtLength = 128 * 1024;

function isBase64Url(value: string) {
  return /^[A-Za-z0-9_-]*$/.test(value) && value.length % 4 !== 1;
}

function readJson(segment: string, label: string) {
  try {
    const binary = atob(segment.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    let lossless = true;
    const value: unknown = JSON.parse(text, (_key, item: unknown, context?: { source?: string }) => {
      if (typeof item === "number" && String(item) !== context?.source) lossless = false;
      return item;
    });
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error();
    return lossless ? JSON.stringify(value, null, 2) : text;
  } catch {
    throw new Error(`${label} doit contenir un objet JSON UTF-8 valide.`);
  }
}

export function decodeJwt(input: string) {
  if (input.length > maxJwtLength) throw new Error("Le jeton dépasse la taille maximale de 128 Ko.");
  const parts = input.trim().replace(/^Bearer\s+/i, "").split(".");
  if (parts.length === 5 && parts.every(isBase64Url)) {
    throw new Error("Ce format correspond à un jeton chiffré (JWE). Collez un JWT dont le contenu est lisible.");
  }
  const [header, payload] = parts;
  if (parts.length !== 3 || !header || !payload || !parts.every(isBase64Url)) {
    throw new Error("Collez un JWT compact à trois segments séparés par des points.");
  }
  return { header: readJson(header, "L’en-tête"), payload: readJson(payload, "Le contenu") };
}
