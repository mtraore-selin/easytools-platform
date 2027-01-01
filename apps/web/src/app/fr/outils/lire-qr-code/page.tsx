import type { Metadata } from "next";
import { QrReaderWorkspace } from "../../../../features/qr-reader/QrReaderWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Lire un QR code · EasyBusiness" },
  description: "Lisez le contenu d’un QR code dans une photo ou une capture d’écran, directement dans le navigateur.",
};

export default function QrReaderPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Lire un QR code</h1>
        <p className="hero-copy">{metadata.description}</p>
      </section>
      <QrReaderWorkspace />
    </main>
  );
}
