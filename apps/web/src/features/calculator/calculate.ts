export type Angle = "DEG" | "RAD";

function checked(value: number) {
  if (!Number.isFinite(value)) throw new Error("Résultat non défini ou trop grand.");
  return value;
}

function apply(name: string, value: number, mode: Angle) {
  const scale = mode === "DEG" ? Math.PI / 180 : 1;
  const angle = value * scale;
  switch (name) {
    case "sin": return Math.sin(angle);
    case "cos": return Math.cos(angle);
    case "tan":
      if (Math.abs(Math.cos(angle)) < 1e-15) throw new Error("Tangente non définie pour cet angle.");
      return Math.tan(angle);
    case "asin": return Math.asin(value) / scale;
    case "acos": return Math.acos(value) / scale;
    case "atan": return Math.atan(value) / scale;
    case "sqrt": return Math.sqrt(value);
    case "ln": return Math.log(value);
    case "log": return Math.log10(value);
    case "abs": return Math.abs(value);
    default: throw new Error("Fonction inconnue.");
  }
}

export function calculate(source: string, mode: Angle, answer = 0): number {
  if (source.length > 256) throw new Error("Expression trop longue.");
  const text = source.toLowerCase().replaceAll(",", ".").replaceAll("×", "*")
    .replaceAll("÷", "/").replaceAll("−", "-").replaceAll("√", "sqrt");
  const tokens = text.match(/(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[a-z]+|\S/g) ?? [];
  let index = 0;
  const syntax = new Error("Vérifiez les nombres, les opérateurs et les parenthèses.");
  function take(symbol: string) {
    if (tokens[index] !== symbol) return false;
    index++;
    return true;
  }

  function primary(): number {
    const token = tokens[index++];
    if (!token) throw syntax;
    if (token === "π" || token === "pi") return Math.PI;
    if (token === "e") return Math.E;
    if (token === "ans") return answer;
    if (/^[.\d]/.test(token)) return checked(Number(token));
    if (token !== "(" && (!/^[a-z]+$/.test(token) || !take("("))) throw syntax;
    const value = sum();
    if (!take(")")) throw syntax;
    return token === "(" ? value : checked(apply(token, value, mode));
  }

  // Powers associate to the right and bind more tightly than a leading minus.
  function power(): number {
    if (take("-")) return -power();
    if (take("+")) return power();
    let value = primary();
    while (take("!")) {
      if (!Number.isInteger(value) || value < 0 || value > 170) throw new Error("La factorielle exige un entier de 0 à 170.");
      let product = 1;
      for (let i = 2; i <= value; i++) product *= i;
      value = product;
    }
    return take("^") ? checked(value ** power()) : value;
  }

  function product() {
    let value = power();
    while (index < tokens.length) {
      if (take("*") || /^[a-zπ(]/.test(tokens[index])) value = checked(value * power());
      else if (take("/")) {
        const divisor = power();
        if (divisor === 0) throw new Error("Division par zéro impossible.");
        value = checked(value / divisor);
      } else break;
    }
    return value;
  }

  function sum() {
    let value = product();
    while (index < tokens.length) {
      if (take("+")) value = checked(value + product());
      else if (take("-")) value = checked(value - product());
      else break;
    }
    return value;
  }

  const result = sum();
  if (index !== tokens.length) throw syntax;
  return result;
}
