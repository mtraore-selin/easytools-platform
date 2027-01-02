import type { Metadata } from "next";
import { ContractWorkspace } from "../../../../features/contract/ContractWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Générer un contrat · EasyBusiness" },
  description: "Choisissez un modèle, rédigez vos clauses et enregistrez le contrat en PDF dans votre navigateur.",
};

export default function ContractPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Générer un contrat</h1>
        <p className="hero-copy">{metadata.description}</p>
      </section>
      <ContractWorkspace />
    </main>
  );
}
