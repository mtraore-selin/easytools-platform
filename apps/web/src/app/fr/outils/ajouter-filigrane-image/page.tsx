import type { Metadata } from "next";
import { WatermarkImageWorkspace } from "../../../../features/image-conversion/ui/WatermarkImageWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Ajouter un filigrane à une image · EasyImage" },
  description: "Ajoutez un filigrane texte à votre image directement dans votre navigateur.",
};

export default function WatermarkImagePage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Ajouter un filigrane à une image</h1>
        <p className="hero-copy">Saisissez votre texte, ajustez-le sur l’aperçu et téléchargez l’image en PNG.</p>
      </section>
      <WatermarkImageWorkspace />
    </main>
  );
}
