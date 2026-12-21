"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { getModuleCategory, toolModules } from "./tool-directory";

export function SiteBrand() {
  const pathname = usePathname();
  const category = getModuleCategory(pathname);
  return (
    <div className="site-brand">
      <Link href="/" prefetch={false} className="home-link" aria-label="Accueil EasyTools" aria-current={pathname === "/" ? "page" : undefined}>
        <span className="brand-mark" aria-hidden="true">E</span>
        <span className="brand-wordmark">EasyTools</span>
      </Link>
      <nav className="module-links" aria-label="Modules EasyTools">
        {Object.entries(toolModules).map(([id, toolModule]) => (
          <Link key={id} href={toolModule.path} prefetch={false}
            aria-current={pathname === toolModule.path ? "page" : category === id ? "true" : undefined}>{toolModule.name}</Link>
        ))}
      </nav>
    </div>
  );
}
