import type { Metadata } from "next";
import { ImageEditWorkspace } from "../../../../features/image-conversion/ui/ImageEditWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Améliorer une image · EasyImage" },
  description: "Ajustez la netteté et le contraste d’une image JPG, PNG ou WebP dans votre navigateur.",
};

export default function EnhanceImagePage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Améliorer une image</h1>
        <p className="hero-copy">
          Ajustez la netteté et le contraste en voyant le résultat en direct.
          La retouche se fait dans votre navigateur.
        </p>
      </section>
      <ImageEditWorkspace kind="enhance" />
    </main>
  );
}
