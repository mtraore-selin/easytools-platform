import type { Metadata } from "next";

import { CompressPdfWorkspace } from "../../../../features/compress-pdf/ui/CompressPdfWorkspace";

export const metadata: Metadata = {
  title: "Compresser un PDF gratuitement",
  description: "Optimisez la taille d’un PDF dans votre navigateur, sans téléversement.",
};

export default function CompressPdfPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Compresser un PDF</h1>
        <p className="hero-copy">
          Optimisez votre PDF dans votre navigateur, sans téléversement.
          Choisissez le mode standard pour préserver les images, ou la compression forte pour alléger les JPEG intégrés.
        </p>
      </section>
      <CompressPdfWorkspace />
    </main>
  );
}
