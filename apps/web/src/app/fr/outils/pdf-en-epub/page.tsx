import type { Metadata } from "next";
import { PdfToEpubWorkspace } from "../../../../features/pdf-to-epub/PdfToEpubWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un PDF en EPUB · EasyConvert" },
  description: "Convertissez le texte sélectionnable d’un PDF en livre EPUB à mise en page adaptable, dans votre navigateur.",
};

export default function PdfToEpubPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un PDF en EPUB</h1>
        <p className="hero-copy">
          Transformez le texte sélectionnable d’un PDF en un livre dont la mise en page s’adapte à votre liseuse.
          Vérifiez l’aperçu avant de télécharger votre EPUB.
        </p>
      </section>
      <PdfToEpubWorkspace />
    </main>
  );
}
