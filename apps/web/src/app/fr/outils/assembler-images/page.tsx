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
        <p className="hero-copy">Placez vos images côte à côte ou l’une au-dessus de l’autre, puis téléchargez le montage en PNG.</p>
      </section>
      <AssembleImagesWorkspace />
    </main>
  );
}
