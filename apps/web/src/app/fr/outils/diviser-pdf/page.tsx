import type { Metadata } from "next";

import { SplitPdfWorkspace } from "../../../../features/split-pdf/ui/SplitPdfWorkspace";

export const metadata: Metadata = {
  title: "Diviser un PDF gratuitement",
  description: "Coupez un PDF en deux directement dans votre navigateur, sans téléversement.",
};

export default function SplitPdfPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Diviser un PDF</h1>
        <p className="hero-copy">
          Choisissez la page après laquelle couper, puis téléchargez les deux parties.
        </p>
      </section>
      <SplitPdfWorkspace />
      <section className="how-it-works" aria-labelledby="how-title">
        <h2 id="how-title">Comment diviser un PDF ?</h2>
        <ol>
          <li><strong>Ajoutez</strong><p>Sélectionnez un PDF d’au moins deux pages.</p></li>
          <li><strong>Choisissez</strong><p>Indiquez après quelle page couper.</p></li>
          <li><strong>Téléchargez</strong><p>Récupérez séparément les deux parties.</p></li>
        </ol>
      </section>
    </main>
  );
}
