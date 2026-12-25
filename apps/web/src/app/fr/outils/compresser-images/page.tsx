import type { Metadata } from "next";
import { CompressImageBatchWorkspace } from "../../../../features/compress-image/ui/CompressImageBatchWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Compresser des images par lot · EasyImage" },
  description: "Compressez plusieurs images et téléchargez-les dans un ZIP directement dans votre navigateur.",
};

export default function CompressImageBatchPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Compresser des images par lot</h1>
        <p className="hero-copy">
          Appliquez le même réglage à toutes vos images. Les PNG allégés deviennent des WebP et les fichiers sans gain restent dans leur format d’origine.
        </p>
      </section>
      <CompressImageBatchWorkspace />
    </main>
  );
}
