import type { Metadata } from "next";
import { PowerPointToPdfWorkspace } from "../../../../features/powerpoint-to-pdf/PowerPointToPdfWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un PowerPoint en PDF · EasyConvert" },
  description: "Prévisualisez les diapositives d’un PowerPoint et enregistrez une page PDF par diapositive dans votre navigateur.",
};

export default function PowerPointToPdfPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un PowerPoint en PDF</h1>
        <p className="hero-copy">
          Parcourez les diapositives et enregistrez leur rendu statique en PDF, avec une diapositive par page.
        </p>
      </section>
      <PowerPointToPdfWorkspace />
    </main>
  );
}
