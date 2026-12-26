import type { Metadata } from "next";
import { EpubToWordWorkspace } from "../../../../features/epub-to-pdf/EpubToPdfWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un EPUB en Word · EasyConvert" },
  description: "Convertissez un EPUB en DOCX modifiable avec ses chapitres, ses titres et ses illustrations compatibles.",
};

export default function EpubToWordPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un EPUB en Word</h1>
        <p className="hero-copy">
          Retrouvez les chapitres, les titres et les illustrations compatibles dans un document Word modifiable.
          La mise en page est adaptée à Word et le livre reste sur votre appareil.
        </p>
      </section>
      <EpubToWordWorkspace />
    </main>
  );
}
