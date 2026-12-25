import type { Metadata } from "next";
import { BorderImageWorkspace } from "../../../../features/image-conversion/ui/BorderImageWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Ajouter une bordure à une image · EasyImage" },
  description: "Ajoutez un cadre coloré à votre image directement dans votre navigateur.",
};

export default function BorderImagePage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Ajouter une bordure à une image</h1>
        <p className="hero-copy">Choisissez une couleur et une épaisseur. La bordure entoure l’image sans rogner ses bords.</p>
      </section>
      <BorderImageWorkspace />
    </main>
  );
}
