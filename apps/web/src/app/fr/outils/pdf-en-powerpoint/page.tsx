import type { Metadata } from "next";
import { PdfToPowerPointWorkspace } from "../../../../features/pdf-to-powerpoint/PdfToPowerPointWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un PDF en PowerPoint · EasyConvert" },
  description: "Convertissez un PDF en présentation PowerPoint avec du texte modifiable ou des pages en images, dans votre navigateur.",
};

export default function PdfToPowerPointPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un PDF en PowerPoint</h1>
        <p className="hero-copy">
          Transformez chaque page en une diapositive 16:9.
          Choisissez le texte modifiable ou les pages en images, puis vérifiez l’aperçu.
        </p>
      </section>
      <PdfToPowerPointWorkspace />
    </main>
  );
}
