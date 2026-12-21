import type { Metadata } from "next";
import { ImageEditWorkspace } from "../../../../features/image-conversion/ui/ImageEditWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir une image en noir et blanc · EasyImage" },
  description: "Convertissez une image JPG, PNG ou WebP en niveaux de gris directement dans votre navigateur.",
};

export default function GrayscaleImagePage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir une image en noir et blanc</h1>
        <p className="hero-copy">
          Transformez les couleurs en nuances de gris et comparez le résultat avec l’original.
          La conversion conserve le format et les dimensions de l’image.
        </p>
      </section>
      <ImageEditWorkspace kind="grayscale" />
    </main>
  );
}
