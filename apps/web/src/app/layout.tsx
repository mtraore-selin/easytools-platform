import type { Metadata } from "next";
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
          <a className="brand" href="/fr/outils/fusionner-pdf" aria-label="EasyPDF, accueil">
            <span className="brand-mark" aria-hidden="true">E</span>
            <span>Easy<span>PDF</span></span>
          </a>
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
