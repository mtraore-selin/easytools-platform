import type { Metadata } from "next";
import { WordToPdfWorkspace } from "../../../../features/word-to-pdf/WordToPdfWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un Word en PDF · EasyConvert" },
  description: "Prévisualisez un fichier DOCX et enregistrez-le en PDF, directement dans votre navigateur.",
};

export default function WordToPdfPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un Word en PDF</h1>
        <p className="hero-copy">
          Prévisualisez le document avant de l’enregistrer en PDF. Le fichier reste sur votre appareil.
          La pagination peut varier selon les polices et la mise en page.
        </p>
      </section>
      <WordToPdfWorkspace />
    </main>
  );
}
