import type { Metadata } from "next";
import { LatexWorkspace } from "../../../../features/latex-to-pdf/LatexWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un LaTeX en PDF · EasyStudent" },
  description: "Compilez un document LaTeX avec PDFLaTeX directement dans votre navigateur.",
};

export default function LatexToPdfPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un LaTeX en PDF</h1>
        <p className="hero-copy">Importez un fichier .tex ou collez votre document LaTeX, puis compilez-le directement dans votre navigateur.</p>
      </section>
      <LatexWorkspace />
    </main>
  );
}
