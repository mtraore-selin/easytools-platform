import type { Metadata } from "next";
import { DataConversionWorkspace } from "../../../../features/data-conversion/DataConversionWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Encoder ou décoder du Base64 · EasyDev" },
  description: "Convertissez du texte UTF-8 en Base64 et inversement.",
};

export default function Base64Page() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Encoder ou décoder du Base64</h1>
        <p className="hero-copy">Convertissez du texte UTF-8 en Base64 et inversement, directement dans votre navigateur.</p>
      </section>
      <DataConversionWorkspace format="base64" />
    </main>
  );
}
