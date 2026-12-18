import type { Metadata } from "next";

import { MergePdfWorkspace } from "../../../../features/merge-pdf/ui/MergePdfWorkspace";

export const metadata: Metadata = {
  title: "Fusionner des PDF gratuitement",
  description: "Réunissez plusieurs PDF directement dans votre navigateur, sans téléversement.",
};

export default function MergePdfPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <p className="eyebrow">Outil PDF gratuit</p>
        <h1 id="page-title">Fusionnez vos PDF.<br /><span>Gardez vos fichiers privés.</span></h1>
        <p className="hero-copy">
          Réunissez plusieurs documents en quelques secondes. Tout se passe dans votre navigateur,
          sans compte et sans envoi vers un serveur.
        </p>
        <div className="trust-row" aria-label="Avantages">
          <span>Sans inscription</span>
          <span>Compatible mobile</span>
          <span>Aucun téléversement</span>
        </div>
      </section>
      <MergePdfWorkspace />
      <section className="how-it-works" aria-labelledby="how-title">
        <p className="eyebrow">Simple par conception</p>
        <h2 id="how-title">Trois étapes, rien de plus</h2>
        <ol>
          <li><span>01</span><strong>Ajoutez</strong><p>Sélectionnez au moins deux fichiers PDF.</p></li>
          <li><span>02</span><strong>Organisez</strong><p>Placez-les dans l’ordre souhaité.</p></li>
          <li><span>03</span><strong>Téléchargez</strong><p>Récupérez instantanément le document fusionné.</p></li>
        </ol>
      </section>
    </main>
  );
}
