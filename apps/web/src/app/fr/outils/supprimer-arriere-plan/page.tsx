import type { Metadata } from "next";
import { RemoveImageBackgroundWorkspace } from "../../../../features/remove-image-background/ui/RemoveImageBackgroundWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Supprimer l’arrière-plan d’une image · EasyImage" },
  description: "Détourez le sujet principal d’une image et téléchargez un PNG transparent directement dans votre navigateur.",
};

export default function RemoveImageBackgroundPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Supprimer l’arrière-plan d’une image</h1>
        <p className="hero-copy">
          Isolez le sujet principal et téléchargez un PNG transparent. Pour de meilleurs résultats, choisissez
          une photo où le sujet se détache du fond.
        </p>
        <p className="hero-copy">Le détourage se fait dans votre navigateur. Le premier chargement peut prendre quelques secondes.</p>
      </section>
      <RemoveImageBackgroundWorkspace />
    </main>
  );
}
