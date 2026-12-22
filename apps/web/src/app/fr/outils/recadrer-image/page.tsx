import type { Metadata } from "next";
import { CropImageWorkspace } from "../../../../features/image-conversion/ui/CropImageWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Recadrer une image · EasyImage" },
  description: "Sélectionnez la partie à garder et recadrez votre image directement dans votre navigateur.",
};

export default function CropImagePage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Recadrer une image</h1>
        <p className="hero-copy">Gardez la partie qui vous intéresse. Le recadrage se fait dans votre navigateur.</p>
      </section>
      <CropImageWorkspace />
    </main>
  );
}
