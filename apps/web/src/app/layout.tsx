import type { Metadata } from "next";
import type { ReactNode } from "react";

import { ToolNavigation } from "./ToolNavigation";
import { SiteBrand } from "./SiteBrand";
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
          <div className="header-inner">
            <SiteBrand />
            <ToolNavigation />
            <span className="header-badge">100 % local</span>
          </div>
        </header>
        {children}
        <footer className="site-footer">
          <p>Vos fichiers restent sur votre appareil.</p>
        </footer>
      </body>
    </html>
  );
}
