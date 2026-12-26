import type { Metadata } from "next";
import { PdfToWordWorkspace } from "../../../../features/pdf-to-word/ui/PdfToWordWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un PDF en Word · EasyConvert" },
  description: "Récupérez le texte sélectionnable d’un PDF dans un document Word modifiable, directement dans votre navigateur.",
};

export default function PdfToWordPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un PDF en Word</h1>
        <p className="hero-copy">
          Récupérez le texte sélectionnable dans un fichier Word modifiable. Le fichier utilise une mise en page simple, sans les images ni la mise en forme du PDF.
        </p>
      </section>
      <PdfToWordWorkspace />
    </main>
  );
}
