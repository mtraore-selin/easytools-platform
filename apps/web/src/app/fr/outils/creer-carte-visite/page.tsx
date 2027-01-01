import type { Metadata } from "next";
import { BusinessCardWorkspace } from "../../../../features/business-card/BusinessCardWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Créer une carte de visite · EasyBusiness" },
  description: "Personnalisez une carte de visite de 85 × 55 mm et téléchargez-la en PDF ou en PNG.",
};

export default function BusinessCardPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Créer une carte de visite</h1>
        <p className="hero-copy">{metadata.description}</p>
      </section>
      <BusinessCardWorkspace />
    </main>
  );
}
