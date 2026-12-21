import type { Metadata } from "next";
import { ImagesToPdfWorkspace } from "../../../../features/images-to-pdf/ui/ImagesToPdfWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir des images en PDF · EasyImage" },
  description: "Assemblez vos images JPG, PNG ou WebP dans un PDF A4 directement dans votre navigateur.",
};

export default function ImagesToPdfPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir des images en PDF</h1>
        <p className="hero-copy">
          Ajoutez vos images et rangez-les dans l’ordre souhaité. Chaque image occupe une page A4,
          en portrait ou en paysage selon son orientation.
        </p>
      </section>
      <ImagesToPdfWorkspace />
    </main>
  );
}
