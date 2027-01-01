import type { Metadata } from "next";
import { DataConversionWorkspace } from "../../../../features/data-conversion/DataConversionWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir XML ↔ JSON · EasyDev" },
  description: "Convertissez un document XML en JSON, ou un JSON en XML, directement dans le navigateur.",
};

export default function XmlJsonPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir XML ↔ JSON</h1>
      </section>
      <DataConversionWorkspace format="xml" />
    </main>
  );
}
