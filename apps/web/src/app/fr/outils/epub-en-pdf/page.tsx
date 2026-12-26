import type { Metadata } from "next";
import { EpubToPdfWorkspace } from "../../../../features/epub-to-pdf/EpubToPdfWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un EPUB en PDF · EasyConvert" },
  description: "Préparez vos chapitres EPUB pour l’impression en PDF A4 directement dans votre navigateur.",
};

export default function EpubToPdfPage() {
  return (
    <main id="contenu" className="epub-print-page">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un EPUB en PDF</h1>
        <p className="hero-copy">
          Prévisualisez le texte et les illustrations compatibles dans une mise en page A4 simplifiée, puis enregistrez le PDF.
          Le livre reste sur votre appareil.
        </p>
      </section>
      <EpubToPdfWorkspace />
    </main>
  );
}
