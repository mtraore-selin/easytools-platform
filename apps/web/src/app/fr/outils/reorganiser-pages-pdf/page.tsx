import type { Metadata } from "next";
import { ReorderPdfWorkspace } from "../../../../features/reorder-pdf/ui/ReorderPdfWorkspace";

export const metadata: Metadata = {
  title: "Réorganiser les pages d’un PDF gratuitement",
  description: "Changez l’ordre des pages et téléchargez votre PDF directement dans votre navigateur.",
};

export default function ReorderPdfPagesPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Réorganiser les pages d’un PDF</h1>
        <p className="hero-copy">
          Changez l’ordre de vos pages et téléchargez un nouveau PDF. Votre fichier reste dans votre navigateur.
        </p>
        <p className="document-warning">
          Conservez l’original si votre document contient des signets, des formulaires ou des signatures.
        </p>
      </section>
      <ReorderPdfWorkspace />
    </main>
  );
}
