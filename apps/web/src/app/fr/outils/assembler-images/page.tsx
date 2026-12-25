import type { Metadata } from "next";
import { AssembleImagesWorkspace } from "../../../../features/image-conversion/ui/AssembleImagesWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Assembler deux images · EasyImage" },
  description: "Assemblez deux images côte à côte ou à la verticale directement dans votre navigateur.",
};

export default function AssembleImagesPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Assembler deux images</h1>
        <p className="hero-copy">Choisissez une disposition, déplacez vos images sur l’aperçu, puis téléchargez le montage en PNG.</p>
      </section>
      <AssembleImagesWorkspace />
    </main>
  );
}
