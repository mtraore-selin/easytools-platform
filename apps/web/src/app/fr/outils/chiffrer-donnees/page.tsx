import type { Metadata } from "next";
import { LocalEncryptionWorkspace } from "../../../../features/local-encryption/LocalEncryptionWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Chiffrer et déchiffrer des données · EasyDev" },
  description: "Protégez du texte ou un fichier avec une phrase secrète ou une clé, directement dans le navigateur.",
};

export default function LocalEncryptionPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Chiffrer et déchiffrer des données</h1>
        <p className="hero-copy">{metadata.description}</p>
      </section>
      <LocalEncryptionWorkspace />
    </main>
  );
}
