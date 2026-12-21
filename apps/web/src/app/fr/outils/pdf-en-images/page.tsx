import type { Metadata } from "next";
import { PdfToImagesWorkspace } from "../../../../features/pdf-to-images/ui/PdfToImagesWorkspace";

export const metadata: Metadata = {
  title: "Convertir les pages PDF en images",
  description: "Convertissez des pages entières d’un PDF en PNG ou JPG dans votre navigateur.",
};

export default function PdfToImagesPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir les pages PDF en images</h1>
        <p className="hero-copy">
          Transformez chaque page choisie en PNG ou JPG. Plusieurs pages sont regroupées dans un fichier ZIP.
          Le traitement se fait dans votre navigateur.
        </p>
      </section>
      <PdfToImagesWorkspace />
    </main>
  );
}
