import type { Metadata } from "next";
import type { ReactNode } from "react";

import { ToolNavigation } from "./ToolNavigation";
import { SiteBrand } from "./SiteBrand";
import "./styles.css";

export const metadata: Metadata = {
  title: {
    default: "EasyTools — PDF, images et conversion de documents",
    template: "%s · EasyPDF",
  },
  description: "Des outils gratuits pour vos PDF, vos images et vos documents. Les fichiers restent sur votre appareil.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="fr" data-scroll-behavior="smooth">
      <body>
        <a className="skip-link" href="#contenu">Aller au contenu</a>
        <header className="site-header">
          <div className="header-inner">
            <SiteBrand />
            <ToolNavigation />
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
