import type { Metadata } from "next";
import { DocumentSourceWorkspace } from "../../../../features/document-source/DocumentSourceWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un HTML en PDF · EasyConvert" },
  description: "Importez ou collez votre HTML, prévisualisez les styles intégrés et enregistrez le PDF dans votre navigateur.",
};

export default function HtmlToPdfPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un HTML en PDF</h1>
        <p className="hero-copy">Importez un fichier HTML ou collez son code. Vérifiez le rendu puis enregistrez votre PDF directement dans le navigateur.</p>
      </section>
      <DocumentSourceWorkspace format="html-pdf" />
    </main>
  );
}
