import type { Metadata } from "next";
import { OcrPdfWorkspace } from "../../../../features/ocr-pdf/ui/OcrPdfWorkspace";

export const metadata: Metadata = {
  title: "Rendre un PDF scanné consultable avec l’OCR",
  description: "Ajoutez une couche de texte recherchable à un PDF scanné en français ou en anglais, sans téléversement.",
};

export default function OcrPdfPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Rendre un PDF scanné consultable</h1>
        <p className="hero-copy">
          Reconnaissez le texte d’un scan pour le rechercher ou le copier dans le PDF. Le traitement se fait dans votre navigateur.
        </p>
      </section>
      <OcrPdfWorkspace />
    </main>
  );
}
