export function getPasswordError(password: string): string | undefined {
  if (!password.trim()) return "Saisissez un mot de passe.";
  if (/\p{Cc}/u.test(password)) return "Le mot de passe contient un caractère de contrôle.";
  if (new TextEncoder().encode(password).byteLength > 127) return "Le mot de passe dépasse 127 octets en UTF-8.";
}
