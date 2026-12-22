import type { Metadata } from "next";
import { ImageConversionWorkspace } from "../../../../features/image-conversion/ui/ImageConversionWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un JPG ou PNG en WebP · EasyImage" },
  description: "Convertissez vos images JPG ou PNG en WebP dans votre navigateur.",
};

export default function ImageToWebpPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un JPG ou PNG en WebP</h1>
        <p className="hero-copy">
          Exportez votre image en WebP en conservant ses dimensions et sa transparence. La conversion se fait dans votre navigateur.
        </p>
      </section>
      <ImageConversionWorkspace sourceFormat="jpg-or-png" />
    </main>
  );
}
