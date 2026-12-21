import type { Metadata } from "next";
import { ImageConversionWorkspace } from "../../../../features/image-conversion/ui/ImageConversionWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un WebP en PNG · EasyImage" },
  description: "Convertissez une image WebP fixe en PNG en préservant sa transparence, dans votre navigateur.",
};

export default function WebpToPngPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un WebP en PNG</h1>
        <p className="hero-copy">
          Importez une image WebP fixe et téléchargez-la en PNG. La conversion conserve la transparence
          et se fait dans votre navigateur.
        </p>
      </section>
      <ImageConversionWorkspace sourceFormat="webp" />
    </main>
  );
}
