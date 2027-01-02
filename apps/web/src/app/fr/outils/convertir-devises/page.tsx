import type { Metadata } from "next";
import { CurrencyWorkspace } from "../../../../features/currency/CurrencyWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir des devises · EasyBusiness" },
  description: "Calculez un montant dans une autre devise avec les taux de référence de la Banque centrale européenne.",
};

export default function CurrencyPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir des devises</h1>
        <p className="hero-copy">{metadata.description}</p>
      </section>
      <CurrencyWorkspace />
    </main>
  );
}
