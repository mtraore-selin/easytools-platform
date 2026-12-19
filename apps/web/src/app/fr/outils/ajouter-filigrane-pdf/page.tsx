import type { Metadata } from "next";
import { WatermarkPdfWorkspace } from "../../../../features/watermark-pdf/ui/WatermarkPdfWorkspace";

export const metadata: Metadata = {
  title: "Ajouter un filigrane à un PDF gratuitement",
  description: "Ajoutez un filigrane texte aux pages de votre choix et téléchargez le PDF depuis votre navigateur.",
};

export default function WatermarkPdfPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Ajouter un filigrane à un PDF</h1>
        <p className="hero-copy">
          Personnalisez votre filigrane et prévisualisez-le sur les pages de votre choix. Le PDF reste dans votre navigateur.
        </p>
      </section>
      <WatermarkPdfWorkspace />
    </main>
  );
}
