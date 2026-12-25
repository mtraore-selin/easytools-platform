import type { Metadata } from "next";
import { ImageConversionWorkspace } from "../../../../features/image-conversion/ui/ImageConversionWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Supprimer les métadonnées d’une image · EasyImage" },
  description: "Retirez les données de localisation et de prise de vue d’une image en créant une copie PNG dans votre navigateur.",
};

export default function RemoveImageMetadataPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Supprimer les métadonnées d’une image</h1>
        <p className="hero-copy">
          Retirez les données GPS et de prise de vue d’un JPG, d’un PNG ou d’un WebP fixe.
          La copie est créée dans votre navigateur et peut être plus volumineuse au format PNG.
        </p>
      </section>
      <ImageConversionWorkspace sourceFormat="raster" />
    </main>
  );
}
