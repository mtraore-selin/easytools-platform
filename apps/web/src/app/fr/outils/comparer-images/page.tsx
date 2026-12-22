import type { Metadata } from "next";
import { CompareImagesWorkspace } from "../../../../features/image-conversion/ui/CompareImagesWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Comparer deux images · EasyImage" },
  description: "Comparez un original et une version retouchée avec un séparateur avant-après dans votre navigateur.",
};

export default function CompareImagesPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Comparer deux images</h1>
        <p className="hero-copy">Déplacez le séparateur pour voir les différences entre l’original et l’image retouchée.</p>
      </section>
      <CompareImagesWorkspace />
    </main>
  );
}
