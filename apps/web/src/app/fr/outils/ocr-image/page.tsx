import type { Metadata } from "next";
import { OcrImageWorkspace } from "../../../../features/ocr-image/ui/OcrImageWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Reconnaître le texte d’une image · EasyImage" },
  description: "Extrayez le texte français ou anglais d’une photo dans votre navigateur, puis copiez-le ou téléchargez-le en TXT.",
};

export default function OcrImagePage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Reconnaître le texte d’une image</h1>
        <p className="hero-copy">
          Récupérez le texte d’une photo ou d’une capture d’écran pour le copier ou le télécharger.
          L’image reste sur votre appareil.
        </p>
      </section>
      <OcrImageWorkspace />
    </main>
  );
}
