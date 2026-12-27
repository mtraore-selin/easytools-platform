import type { Metadata } from "next";
import { ExcelToPdfWorkspace } from "../../../../features/excel-to-pdf/ExcelToPdfWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un Excel en PDF · EasyConvert" },
  description: "Prévisualisez les feuilles d’un classeur Excel et enregistrez-les en PDF depuis votre navigateur.",
};

export default function ExcelToPdfPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un Excel en PDF</h1>
        <p className="hero-copy">
          Choisissez les feuilles de votre classeur à inclure et vérifiez leur aperçu avant de les enregistrer en PDF.
        </p>
      </section>
      <ExcelToPdfWorkspace />
    </main>
  );
}
