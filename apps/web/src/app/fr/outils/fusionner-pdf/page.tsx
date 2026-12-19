import type { Metadata } from "next";

import { MergePdfWorkspace } from "../../../../features/merge-pdf/ui/MergePdfWorkspace";

export const metadata: Metadata = {
  title: "Fusionner des PDF gratuitement",
  description: "Réunissez plusieurs PDF directement dans votre navigateur, sans téléversement.",
};

export default function MergePdfPage() {
  return (
    <main id="contenu">
      <div className="merge-stage">
        <section className="hero merge-hero" aria-labelledby="page-title">
          <p className="eyebrow">Assembler des documents</p>
          <h1 id="page-title">Fusionner des PDF</h1>
          <p className="hero-copy">Ajoutez vos documents et choisissez leur ordre pour créer un seul PDF.</p>
        </section>
        <MergePdfWorkspace />
      </div>
      <section className="how-it-works" aria-labelledby="how-title">
        <h2 id="how-title">Comment fusionner des PDF ?</h2>
        <ol>
          <li><strong>Ajoutez vos fichiers</strong><p>Sélectionnez au moins deux PDF.</p></li>
          <li><strong>Vérifiez l’ordre</strong><p>Faites glisser un fichier ou utilisez les flèches.</p></li>
          <li><strong>Lancez la fusion</strong><p>Le PDF fusionné se télécharge sur votre appareil.</p></li>
        </ol>
      </section>
    </main>
  );
}
