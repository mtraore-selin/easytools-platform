import type { Metadata } from "next";
import { EpubToPowerPointWorkspace } from "../../../../features/epub-to-pdf/EpubToPdfWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un EPUB en PowerPoint · EasyConvert" },
  description: "Convertissez les chapitres d’un EPUB en diapositives PowerPoint modifiables, directement dans le navigateur.",
};

export default function EpubToPowerPointPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un EPUB en PowerPoint</h1>
        <p className="hero-copy">
          Transformez les chapitres et les illustrations compatibles en diapositives 16:9.
          Parcourez l’aperçu, puis téléchargez un PowerPoint au texte modifiable.
        </p>
      </section>
      <EpubToPowerPointWorkspace />
    </main>
  );
}
