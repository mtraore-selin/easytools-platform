import type { Metadata } from "next";
import { CompressImageWorkspace } from "../../../../features/compress-image/ui/CompressImageWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Compresser une image · EasyImage" },
  description: "Réduisez le poids d’une image JPG, PNG ou WebP directement dans votre navigateur.",
};

export default function CompressImagePage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Compresser une image</h1>
        <p className="hero-copy">
          Réduisez le poids de votre image sans changer ses dimensions.
          Les PNG sont convertis en WebP pour conserver la transparence.
        </p>
      </section>
      <CompressImageWorkspace />
    </main>
  );
}
