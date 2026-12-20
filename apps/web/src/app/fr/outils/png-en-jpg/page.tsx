import type { Metadata } from "next";
import { ImageConversionWorkspace } from "../../../../features/image-conversion/ui/ImageConversionWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un PNG en JPG · EasyImage" },
  description: "Convertissez vos images PNG en JPG avec un fond blanc directement dans votre navigateur.",
};

export default function PngToJpgPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un PNG en JPG</h1>
        <p className="hero-copy">
          Importez une image PNG et téléchargez-la en JPG. Les zones transparentes prennent un fond blanc.
        </p>
      </section>
      <ImageConversionWorkspace sourceFormat="png" />
    </main>
  );
}
