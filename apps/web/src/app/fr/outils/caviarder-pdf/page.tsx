import type { Metadata } from "next";
import { RedactPdfWorkspace } from "../../../../features/redact-pdf/ui/RedactPdfWorkspace";

export const metadata: Metadata = {
  title: "Caviarder un PDF gratuitement",
  description: "Retirez des informations confidentielles d’une copie de votre PDF directement dans votre navigateur.",
};

export default function RedactPdfPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Caviarder un PDF</h1>
        <p className="hero-copy">
          Tracez les zones confidentielles à retirer et téléchargez une copie. Le traitement se fait dans votre navigateur.
        </p>
      </section>
      <RedactPdfWorkspace />
    </main>
  );
}
