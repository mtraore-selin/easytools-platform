import type { Metadata } from "next";
import { PdfToExcelWorkspace } from "../../../../features/pdf-to-excel/PdfToExcelWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un PDF en Excel · EasyConvert" },
  description: "Repérez les tableaux dans un PDF et exportez-les dans des cellules Excel modifiables depuis votre navigateur.",
};

export default function PdfToExcelPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un PDF en Excel</h1>
        <p className="hero-copy">
          Retrouvez les tableaux à colonnes régulières d’un PDF dans un classeur Excel.
          Vérifiez les cellules dans l’aperçu avant de télécharger le fichier.
        </p>
      </section>
      <PdfToExcelWorkspace />
    </main>
  );
}
