import type { Metadata } from "next";
import { ProtectPdfWorkspace } from "../../../../features/protect-pdf/ui/ProtectPdfWorkspace";

export const metadata: Metadata = {
  title: "Protéger un PDF par mot de passe gratuitement",
  description: "Chiffrez une copie de votre PDF et demandez un mot de passe à son ouverture, directement dans le navigateur.",
};

export default function ProtectPdfPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Protéger un PDF par mot de passe</h1>
        <p className="hero-copy">
          Chiffrez une copie de votre PDF en AES-256. Le mot de passe sera demandé à l’ouverture.
        </p>
      </section>
      <ProtectPdfWorkspace />
    </main>
  );
}
