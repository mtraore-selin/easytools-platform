import type { Metadata } from "next";
import { ExtractPdfImagesWorkspace } from "../../../../features/extract-pdf-images/ui/ExtractPdfImagesWorkspace";

export const metadata: Metadata = {
  title: "Extraire les images d’un PDF gratuitement",
  description: "Récupérez les images intégrées à votre PDF et téléchargez-les en PNG, directement depuis votre navigateur.",
};

export default function ExtractPdfImagesPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Extraire les images d’un PDF</h1>
        <p className="hero-copy">Récupérez les images intégrées à votre document et téléchargez-les en PNG.</p>
      </section>
      <ExtractPdfImagesWorkspace />
    </main>
  );
}
