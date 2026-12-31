import type { Metadata } from "next";
import { DocumentSourceWorkspace } from "../../../../features/document-source/DocumentSourceWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un Markdown en Word · EasyConvert" },
  description: "Collez du Markdown ou importez un fichier, puis téléchargez un document Word modifiable dans votre navigateur.",
};

export default function MarkdownToWordPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un Markdown en Word</h1>
        <p className="hero-copy">Importez un fichier ou collez votre Markdown. Vérifiez le contenu dans l’aperçu puis téléchargez un document Word modifiable.</p>
      </section>
      <DocumentSourceWorkspace format="word" />
    </main>
  );
}
