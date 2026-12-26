import type { Metadata } from "next";
import { PdfToWordWorkspace } from "../../../../features/pdf-to-word/ui/PdfToWordWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir un PDF en Word · EasyConvert" },
  description: "Convertissez un PDF en Word en conservant l’apparence de ses pages, ou récupérez son texte modifiable.",
};

export default function PdfToWordPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir un PDF en Word</h1>
        <p className="hero-copy">
          Enregistrez vos pages dans Word en gardant leur apparence, ou récupérez le texte pour le modifier.
        </p>
      </section>
      <PdfToWordWorkspace />
    </main>
  );
}
