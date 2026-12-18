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
        <p className="eyebrow">Outil PDF gratuit</p>
        <h1 id="page-title">Divisez votre PDF.<br /><span>Gardez vos pages privées.</span></h1>
        <p className="hero-copy">
          Choisissez un point de coupure et récupérez deux documents. Tout se passe dans votre
          navigateur, sans compte et sans envoi vers un serveur.
        </p>
        <div className="trust-row" aria-label="Avantages">
          <span>Sans inscription</span>
          <span>Deux fichiers distincts</span>
          <span>Aucun téléversement</span>
        </div>
      </section>
      <SplitPdfWorkspace />
      <section className="how-it-works" aria-labelledby="how-title">
        <p className="eyebrow">Simple par conception</p>
        <h2 id="how-title">Trois étapes, rien de plus</h2>
        <ol>
          <li><span>01</span><strong>Ajoutez</strong><p>Sélectionnez un PDF d’au moins deux pages.</p></li>
          <li><span>02</span><strong>Choisissez</strong><p>Indiquez après quelle page couper.</p></li>
          <li><span>03</span><strong>Téléchargez</strong><p>Récupérez séparément les deux parties.</p></li>
        </ol>
      </section>
    </main>
  );
}
