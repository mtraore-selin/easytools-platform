import type { Metadata } from "next";
import { ImageConversionWorkspace } from "../../../../features/image-conversion/ui/ImageConversionWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un HEIC en JPG · EasyImage" },
  description: "Convertissez une photo HEIC ou HEIF en JPG directement dans votre navigateur.",
};

export default function HeicToJpgPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un HEIC en JPG</h1>
        <p className="hero-copy">
          Sélectionnez une photo HEIC ou HEIF pour télécharger son image principale en JPG.
          La conversion se fait dans votre navigateur.
        </p>
      </section>
      <ImageConversionWorkspace sourceFormat="heic" />
    </main>
  );
}
