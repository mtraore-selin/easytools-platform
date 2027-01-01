import { jsonFormatTool } from "@easytools/tool-manifest";

export const maxJsonBytes = jsonFormatTool.limits.maxFileBytes;
export type JsonMode = "format" | "validate" | "minify";

export function processJson(source: string, mode: JsonMode): string {
  if (source.length > maxJsonBytes || new TextEncoder().encode(source).length > maxJsonBytes) {
    throw new Error("Le JSON dépasse la taille maximale de 512 Ko.");
  }
  try {
    JSON.parse(source);
  } catch (reason) {
    const message = reason instanceof Error ? reason.message : "";
    const match = /\bposition (\d+)/i.exec(message);
    if (!match) throw new Error("JSON invalide. Vérifiez la syntaxe du document.");
    const offset = Number(match[1]);
    const lines = source.slice(0, offset).split(/\r\n|\r|\n/);
    const column = (lines.at(-1)?.length ?? 0) + 1;
    throw new Error(`JSON invalide à la ligne ${lines.length}, colonne ${column}.`);
  }
  if (mode === "validate") return source;

  // Validation above establishes the grammar. Keep the original value tokens, including number spellings.
  const tokens = source.match(/"(?:[^"\\]|\\[\s\S])*"|[{}\[\]:,]|[^\t\n\r "{}\[\]:,]+/g) ?? [];
  if (mode === "minify") return tokens.join("");

  const output: string[] = [];
  let depth = 0;
  let length = 0;
  for (const [index, token] of tokens.entries()) {
    const previous = tokens[index - 1];
    const opens = token === "{" || token === "[";
    const closes = token === "}" || token === "]";
    const previousOpens = previous === "{" || previous === "[";
    if (closes) depth -= 1;
    const lineBreak = (previousOpens && !closes) || (closes && !previousOpens) || previous === ",";
    const prefix = lineBreak ? `\n${"  ".repeat(depth)}` : previous === ":" ? " " : "";
    output.push(prefix, token);
    length += prefix.length + token.length;
    if (length > 4 * 1024 * 1024 || depth > 100) {
      throw new Error("Le document est trop volumineux une fois indenté. Utilisez Valider ou Minifier.");
    }
    if (opens) depth += 1;
  }
  return output.join("");
}
