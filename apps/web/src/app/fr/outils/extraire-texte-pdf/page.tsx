import type { Metadata } from "next";
import { ExtractPdfTextWorkspace } from "../../../../features/extract-pdf-text/ui/ExtractPdfTextWorkspace";

export const metadata: Metadata = {
  title: "Extraire le texte d’un PDF gratuitement",
  description: "Copiez le texte de votre PDF ou téléchargez-le en fichier .txt directement depuis votre navigateur.",
};

export default function ExtractPdfTextPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Extraire le texte d’un PDF</h1>
        <p className="hero-copy">Copiez le texte sélectionnable de votre PDF ou téléchargez-le en fichier .txt.</p>
      </section>
      <ExtractPdfTextWorkspace />
    </main>
  );
}
