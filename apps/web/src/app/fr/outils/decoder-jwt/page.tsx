import type { Metadata } from "next";
import { JwtDecoderWorkspace } from "../../../../features/jwt-decoder/JwtDecoderWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Décoder un jeton JWT · EasyDev" },
  description: "Lisez l’en-tête et le contenu d’un JWT directement dans votre navigateur.",
};

export default function JwtDecoderPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Décoder un jeton JWT</h1>
        <p className="hero-copy">{metadata.description}</p>
      </section>
      <JwtDecoderWorkspace />
    </main>
  );
}
