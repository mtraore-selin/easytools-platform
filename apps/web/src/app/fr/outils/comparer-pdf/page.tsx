import type { Metadata } from "next";
import { ComparePdfWorkspace } from "../../../../features/compare-pdf/ui/ComparePdfWorkspace";

export const metadata: Metadata = {
  title: "Comparer deux PDF gratuitement",
  description: "Repérez les différences visibles entre deux PDF, page par page, sans téléversement.",
};

export default function ComparePdfPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Comparer deux PDF</h1>
        <p className="hero-copy">
          Repérez les différences visibles entre les pages de même numéro. Les deux fichiers restent dans votre navigateur.
        </p>
      </section>
      <ComparePdfWorkspace />
    </main>
  );
}
