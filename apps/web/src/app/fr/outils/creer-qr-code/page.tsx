import type { Metadata } from "next";
import { QrCodeWorkspace } from "../../../../features/qr-code/QrCodeWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Créer un QR code · EasyBusiness" },
  description: "Transformez un lien ou un texte en QR code PNG de 1 024 × 1 024 pixels, directement dans le navigateur.",
};

export default function QrCodePage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Créer un QR code</h1>
        <p className="hero-copy">{metadata.description}</p>
      </section>
      <QrCodeWorkspace />
    </main>
  );
}
