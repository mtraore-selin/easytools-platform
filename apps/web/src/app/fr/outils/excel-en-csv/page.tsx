import type { Metadata } from "next";
import { ExcelToCsvWorkspace } from "../../../../features/excel-to-csv/ExcelToCsvWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un Excel en CSV · EasyConvert" },
  description: "Prévisualisez une feuille Excel puis téléchargez ses données au format CSV.",
};

export default function ExcelToCsvPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un Excel en CSV</h1>
        <p className="hero-copy">Importez un classeur XLSX, choisissez la feuille et téléchargez un CSV UTF‑8.</p>
      </section>
      <ExcelToCsvWorkspace />
    </main>
  );
}
