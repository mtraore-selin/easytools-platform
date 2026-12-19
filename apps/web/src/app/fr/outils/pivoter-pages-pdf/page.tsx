import type { Metadata } from "next";
import { RotatePdfWorkspace } from "../../../../features/rotate-pdf/ui/RotatePdfWorkspace";

export const metadata: Metadata = {
  title: "Faire pivoter les pages d’un PDF gratuitement",
  description: "Tournez une page ou tout un PDF à gauche ou à droite, directement dans votre navigateur.",
};

export default function RotatePdfPagesPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Faire pivoter les pages d’un PDF</h1>
        <p className="hero-copy">
          Remettez une page ou tout le document dans le bon sens. Votre fichier reste dans votre navigateur.
        </p>
      </section>
      <RotatePdfWorkspace />
    </main>
  );
}
