import type { Metadata } from "next";
import { SignPdfWorkspace } from "../../../../features/sign-pdf/ui/SignPdfWorkspace";

export const metadata: Metadata = {
  title: "Ajouter une signature à un PDF gratuitement",
  description: "Dessinez ou saisissez une signature, placez-la sur votre PDF et téléchargez-le depuis votre navigateur.",
};

export default function SignPdfPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Ajouter une signature à un PDF</h1>
        <p className="hero-copy">
          Dessinez ou saisissez votre signature, puis placez-la sur la page. Le PDF reste dans votre navigateur.
        </p>
        <p className="document-warning">La signature ajoutée est une image, sans certificat numérique.</p>
      </section>
      <SignPdfWorkspace />
    </main>
  );
}
