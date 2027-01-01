import type { Metadata } from "next";
import { CsvToExcelWorkspace } from "../../../../features/csv-to-excel/CsvToExcelWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un CSV en Excel · EasyConvert" },
  description: "Prévisualisez les colonnes d’un CSV ou TSV et téléchargez un classeur XLSX directement dans votre navigateur.",
};

export default function CsvToExcelPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un CSV en Excel</h1>
        <p className="hero-copy">Importez un fichier CSV ou TSV, vérifiez les colonnes et téléchargez un classeur Excel modifiable.</p>
      </section>
      <CsvToExcelWorkspace />
    </main>
  );
}
