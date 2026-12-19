import type { Metadata } from "next";
import { PdfPageMarkWorkspace } from "../../../../features/pdf-shared/ui/PdfPageMarkWorkspace";

export const metadata: Metadata = {
  title: "Numéroter les pages d’un PDF gratuitement",
  description: "Ajoutez des numéros aux pages de votre choix et téléchargez le PDF depuis votre navigateur.",
};

export default function NumberPdfPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Numéroter les pages d’un PDF</h1>
        <p className="hero-copy">
          Choisissez le numéro de départ, la position et les pages à numéroter. Le PDF reste dans votre navigateur.
        </p>
      </section>
      <PdfPageMarkWorkspace mode="number" />
    </main>
  );
}
