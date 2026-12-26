import type { Metadata } from "next";
import Link from "next/link";
import { resizeImageBatchTool } from "@easytools/tool-manifest";
import { ResizeImageWorkspace } from "../../../../features/resize-image/ui/ResizeImageWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Redimensionner une image · EasyImage" },
  description: "Changez les dimensions d’une image JPG, PNG ou WebP dans votre navigateur.",
};

export default function ResizeImagePage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Redimensionner une image</h1>
        <p className="hero-copy">
          Réglez la taille en pixels en gardant les proportions et le format de votre image.
          La conversion se fait dans votre navigateur.
        </p>
        <Link className="related-tool-link" href={resizeImageBatchTool.path}>Redimensionner plusieurs images</Link>
      </section>
      <ResizeImageWorkspace />
    </main>
  );
}
