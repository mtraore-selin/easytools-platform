import type { Metadata } from "next";
import { VatWorkspace } from "../../../../features/vat/VatWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Calculer la TVA · EasyBusiness" },
  description: "Passez du prix HT au prix TTC ou retrouvez le montant hors taxes à partir du total.",
};

export default function VatPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Calculer la TVA</h1>
        <p className="hero-copy">{metadata.description}</p>
      </section>
      <VatWorkspace />
    </main>
  );
}
