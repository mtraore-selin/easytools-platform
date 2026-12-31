import type { Metadata } from "next";
import { DocumentSourceWorkspace } from "../../../../features/document-source/DocumentSourceWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un TXT en PDF · EasyConvert" },
  description: "Importez un fichier TXT ou collez votre texte, puis enregistrez un PDF dans votre navigateur.",
};

export default function TxtToPdfPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un TXT en PDF</h1>
        <p className="hero-copy">Importez un fichier TXT ou collez votre texte. Vérifiez le rendu puis enregistrez un PDF au texte sélectionnable.</p>
      </section>
      <DocumentSourceWorkspace format="txt-pdf" />
    </main>
  );
}
