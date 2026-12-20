import type { Metadata } from "next";
import { ImageConversionWorkspace } from "../../../../features/image-conversion/ui/ImageConversionWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un JPG en PNG · EasyImage" },
  description: "Convertissez vos images JPG ou JPEG en PNG directement dans votre navigateur.",
};

export default function JpgToPngPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un JPG en PNG</h1>
        <p className="hero-copy">Importez une image JPG ou JPEG et téléchargez-la en PNG. Tout se passe dans votre navigateur.</p>
      </section>
      <ImageConversionWorkspace sourceFormat="jpg" />
    </main>
  );
}
