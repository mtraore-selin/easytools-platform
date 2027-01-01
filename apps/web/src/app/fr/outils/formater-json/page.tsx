import type { Metadata } from "next";
import { JsonFormatWorkspace } from "../../../../features/json-format/JsonFormatWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Formater et valider un JSON · EasyDev" },
  description: "Vérifiez, indentez ou minifiez un JSON de 512 Ko maximum dans votre navigateur.",
};

export default function JsonFormatPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Formater et valider un JSON</h1>
        <p className="hero-copy">{metadata.description}</p>
      </section>
      <JsonFormatWorkspace />
    </main>
  );
}
