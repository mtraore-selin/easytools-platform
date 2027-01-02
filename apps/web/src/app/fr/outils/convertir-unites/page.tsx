import type { Metadata } from "next";
import { UnitWorkspace } from "../../../../features/unit/UnitWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir des unités · EasyStudent" },
  description: "Convertissez des longueurs, des masses, des températures, des volumes, des surfaces, des durées et des vitesses.",
};

export default function UnitPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir des unités</h1>
        <p className="hero-copy">{metadata.description}</p>
      </section>
      <UnitWorkspace />
    </main>
  );
}
