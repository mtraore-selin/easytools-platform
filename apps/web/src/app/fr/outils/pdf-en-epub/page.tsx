import type { Metadata } from "next";
import { PdfToEpubWorkspace } from "../../../../features/pdf-to-epub/PdfToEpubWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un PDF en EPUB · EasyConvert" },
  description: "Convertissez un PDF en EPUB avec la mise en page d’origine ou un texte adaptable, dans votre navigateur.",
};

export default function PdfToEpubPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un PDF en EPUB</h1>
        <p className="hero-copy">
          Conservez la mise en page de votre PDF ou choisissez un texte qui s’adapte à votre liseuse.
          Vérifiez l’aperçu avant de télécharger votre EPUB.
        </p>
      </section>
      <PdfToEpubWorkspace />
    </main>
  );
}
