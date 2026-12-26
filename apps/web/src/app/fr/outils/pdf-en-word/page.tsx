import type { Metadata } from "next";
import { PdfToWordWorkspace } from "../../../../features/pdf-to-word/ui/PdfToWordWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un PDF en Word · EasyConvert" },
  description: "Convertissez votre PDF en document Word avec du texte modifiable et sa mise en forme.",
};

export default function PdfToWordPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un PDF en Word</h1>
        <p className="hero-copy">
          Récupérez du texte modifiable dans Word avec les principaux styles du PDF. Vous pouvez aussi exporter les pages en images.
        </p>
      </section>
      <PdfToWordWorkspace />
    </main>
  );
}
