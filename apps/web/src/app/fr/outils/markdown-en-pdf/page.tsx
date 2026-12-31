import type { Metadata } from "next";
import { DocumentSourceWorkspace } from "../../../../features/document-source/DocumentSourceWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un Markdown en PDF · EasyConvert" },
  description: "Collez du Markdown ou importez un fichier, vérifiez le rendu puis enregistrez-le en PDF dans votre navigateur.",
};

export default function MarkdownToPdfPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un Markdown en PDF</h1>
        <p className="hero-copy">Importez un fichier ou collez votre Markdown. Vérifiez le rendu puis enregistrez-le en PDF, directement dans votre navigateur.</p>
      </section>
      <DocumentSourceWorkspace />
    </main>
  );
}
