"use client";

import { getToolCategory, jpgToPngTool, mergePdfTool } from "@easytools/tool-manifest";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function SiteBrand() {
  const category = getToolCategory(usePathname());
  return (
    <nav className="module-nav" aria-label="Modules EasyTools">
      <span className="brand-mark" aria-hidden="true">E</span>
      <div className="module-links">
        <Link href={mergePdfTool.path} prefetch={false} aria-current={category === "pdf" ? "true" : undefined}>EasyPDF</Link>
        <Link href={jpgToPngTool.path} prefetch={false} aria-current={category === "image" ? "true" : undefined}>EasyImage</Link>
      </div>
    </nav>
  );
}
