import type { Metadata } from "next";
import { DataConversionWorkspace } from "../../../../features/data-conversion/DataConversionWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir YAML ↔ JSON · EasyDev" },
  description: "Convertissez YAML et JSON dans les deux sens, directement dans le navigateur.",
};

export default function YamlJsonPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir YAML ↔ JSON</h1>
      </section>
      <DataConversionWorkspace format="yaml" />
    </main>
  );
}
