import type { Metadata } from "next";
import { OrientImageWorkspace } from "../../../../features/image-conversion/ui/OrientImageWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Pivoter ou retourner une image · EasyImage" },
  description: "Faites pivoter une image à 90° ou appliquez un effet miroir avec aperçu en direct.",
};

export default function OrientImagePage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Pivoter ou retourner une image</h1>
        <p className="hero-copy">
          Tournez votre photo à 90° ou retournez-la comme dans un miroir. Le traitement se fait dans votre navigateur.
        </p>
      </section>
      <OrientImageWorkspace />
    </main>
  );
}
