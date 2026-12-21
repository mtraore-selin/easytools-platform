import type { Metadata } from "next";
import { ImageConversionWorkspace } from "../../../../features/image-conversion/ui/ImageConversionWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un SVG en PNG · EasyImage" },
  description: "Convertissez un logo ou une illustration SVG en PNG transparent directement dans votre navigateur.",
};

export default function SvgToPngPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un SVG en PNG</h1>
        <p className="hero-copy">
          Transformez un logo ou une illustration SVG en PNG fixe. La conversion préserve la transparence
          et se fait dans votre navigateur.
        </p>
        <p className="hero-copy">Utilisez un SVG autonome, avec ses images et ses polices intégrées.</p>
      </section>
      <ImageConversionWorkspace sourceFormat="svg" />
    </main>
  );
}
