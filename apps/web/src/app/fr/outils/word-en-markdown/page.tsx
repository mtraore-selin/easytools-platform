import type { Metadata } from "next";
import { WordToMarkdownWorkspace } from "../../../../features/word-to-markdown/WordToMarkdownWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un Word en Markdown · EasyConvert" },
  description: "Récupérez les titres, le texte et les tableaux d’un DOCX sous forme de Markdown.",
};

export default function WordToMarkdownPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un Word en Markdown</h1>
        <p className="hero-copy">Importez un document DOCX, vérifiez le résultat puis téléchargez le fichier Markdown.</p>
      </section>
      <WordToMarkdownWorkspace />
    </main>
  );
}
