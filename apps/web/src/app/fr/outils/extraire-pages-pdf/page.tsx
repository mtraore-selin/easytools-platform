import type { Metadata } from "next";
import { RemovePdfWorkspace } from "../../../../features/remove-pdf/ui/RemovePdfWorkspace";

export const metadata: Metadata = {
  title: "Extraire des pages PDF gratuitement",
  description: "Sélectionnez des pages ou des plages et créez un nouveau PDF directement dans votre navigateur.",
};

export default function ExtractPdfPagesPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Extraire des pages PDF</h1>
        <p className="hero-copy">
          Sélectionnez les pages à copier dans un nouveau PDF. Tout se passe dans votre navigateur.
        </p>
        <p className="document-warning">
          Conservez l’original si votre PDF contient des signets, des formulaires ou des signatures.
          Pour effacer des informations confidentielles, utilisez un outil de caviardage.
        </p>
      </section>
      <RemovePdfWorkspace mode="extract" />
    </main>
  );
}
