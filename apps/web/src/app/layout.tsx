import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import "./styles.css";

export const metadata: Metadata = {
  title: {
    default: "EasyPDF — Vos outils PDF simples et privés",
    template: "%s · EasyPDF",
  },
  description: "Des outils PDF gratuits, simples et respectueux de vos fichiers.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="fr">
      <body>
        <a className="skip-link" href="#contenu">Aller au contenu</a>
        <header className="site-header">
          <Link className="brand" href="/fr/outils/fusionner-pdf" aria-label="EasyPDF, accueil">
            <span className="brand-mark" aria-hidden="true">E</span>
            <span>Easy<span>PDF</span></span>
          </Link>
          <nav className="tool-nav" aria-label="Outils PDF">
            <Link href="/fr/outils/fusionner-pdf">Fusionner</Link>
            <Link href="/fr/outils/diviser-pdf">Diviser</Link>
            <Link href="/fr/outils/compresser-pdf">Compresser</Link>
            <Link href="/fr/outils/supprimer-pages-pdf">Supprimer des pages</Link>
            <Link href="/fr/outils/extraire-pages-pdf">Extraire des pages</Link>
            <Link href="/fr/outils/reorganiser-pages-pdf">Réorganiser les pages</Link>
            <Link href="/fr/outils/pivoter-pages-pdf">Faire pivoter</Link>
            <Link href="/fr/outils/signer-pdf">Signer un PDF</Link>
          </nav>
          <span className="header-badge">100 % local</span>
        </header>
        {children}
        <footer className="site-footer">
          <p>EasyPDF traite vos documents sur votre appareil.</p>
        </footer>
      </body>
    </html>
  );
}
