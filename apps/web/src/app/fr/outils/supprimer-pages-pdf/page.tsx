import type { Metadata } from "next";
import { RemovePdfWorkspace } from "../../../../features/remove-pdf/ui/RemovePdfWorkspace";

export const metadata: Metadata = {
  title: "Supprimer des pages PDF gratuitement",
  description: "Retirez des pages d’un PDF et téléchargez le résultat, directement dans votre navigateur.",
};

export default function RemovePdfPagesPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Supprimer des pages PDF</h1>
        <p className="hero-copy">
          Indiquez les pages à retirer et téléchargez un nouveau PDF. Tout se passe dans votre navigateur.
        </p>
        <p className="document-warning">
          Conservez l’original si votre PDF contient des signets, des formulaires ou des signatures.
          Pour effacer des informations confidentielles, utilisez un outil de caviardage.
        </p>
      </section>
      <RemovePdfWorkspace />
    </main>
  );
}
