import type { Metadata } from "next";
import { ResizeImageBatchWorkspace } from "../../../../features/resize-image/ui/ResizeImageBatchWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Redimensionner des images par lot · EasyImage" },
  description: "Réduisez plusieurs images en gardant leurs proportions et téléchargez-les dans un ZIP créé dans votre navigateur.",
};

export default function ResizeImageBatchPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Redimensionner des images par lot</h1>
        <p className="hero-copy">
          Fixez une taille maximale pour les images de votre lot. EasyImage conserve leur format et leurs proportions,
          puis prépare le ZIP dans votre navigateur.
        </p>
      </section>
      <ResizeImageBatchWorkspace />
    </main>
  );
}
