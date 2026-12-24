import type { Metadata } from "next";
import { ImageEditWorkspace } from "../../../../features/image-conversion/ui/ImageEditWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Ajuster les couleurs d’une image · EasyImage" },
  description: "Ajustez la luminosité et la saturation d’une image directement dans votre navigateur.",
};

export default function AdjustImageColorsPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Ajuster les couleurs d’une image</h1>
        <p className="hero-copy">Réglez la luminosité et la saturation, puis comparez l’image avec l’original avant de l’enregistrer.</p>
      </section>
      <ImageEditWorkspace kind="colors" />
    </main>
  );
}
