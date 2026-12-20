"use client";

import {
  comparePdfTool, compressPdfTool, extractPdfImagesTool, extractPdfTextTool, extractPdfTool, getToolCategory, jpgToPngTool, mergePdfTool, numberPdfTool, removePdfTool, reorderPdfTool,
  ocrPdfTool, pngToJpgTool, protectPdfTool, redactPdfTool, rotatePdfTool, signPdfTool, splitPdfTool, watermarkPdfTool,
} from "@easytools/tool-manifest";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const groups = [
  {
    title: "Assembler et exporter",
    items: [
      { tool: mergePdfTool, label: "Fusionner des PDF" },
      { tool: splitPdfTool, label: "Diviser un PDF" },
      { tool: extractPdfTool, label: "Extraire des pages" },
      { tool: extractPdfImagesTool, label: "Extraire des images" },
      { tool: extractPdfTextTool, label: "Extraire le texte" },
      { tool: compressPdfTool, label: "Compresser un PDF" },
      { tool: comparePdfTool, label: "Comparer deux PDF" },
    ],
  },
  {
    title: "Modifier un document",
    items: [
      { tool: removePdfTool, label: "Supprimer des pages" },
      { tool: reorderPdfTool, label: "Réorganiser les pages" },
      { tool: rotatePdfTool, label: "Faire pivoter les pages" },
      { tool: signPdfTool, label: "Signer un PDF" },
      { tool: watermarkPdfTool, label: "Ajouter un filigrane" },
      { tool: numberPdfTool, label: "Numéroter les pages" },
      { tool: redactPdfTool, label: "Caviarder un PDF" },
      { tool: protectPdfTool, label: "Protéger par mot de passe" },
      { tool: ocrPdfTool, label: "Reconnaître le texte d’un scan" },
    ],
  },
  {
    title: "Images",
    items: [
      { tool: jpgToPngTool, label: "Convertir un JPG en PNG" },
      { tool: pngToJpgTool, label: "Convertir un PNG en JPG" },
    ],
  },
] as const;

const pdfShortcuts = [
  { tool: mergePdfTool, label: "Fusionner" },
  { tool: compressPdfTool, label: "Compresser" },
  { tool: signPdfTool, label: "Signer" },
] as const;

const imageShortcuts = [
  { tool: jpgToPngTool, label: "JPG en PNG" },
  { tool: pngToJpgTool, label: "PNG en JPG" },
] as const;

export function ToolNavigation() {
  const pathname = usePathname();
  const shortcuts = getToolCategory(pathname) === "pdf" ? pdfShortcuts : imageShortcuts;
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const expanded = openedOn !== null && openedOn === pathname;
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!expanded) return;
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) setOpenedOn(null);
    }
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, [expanded]);

  return (
    <nav className="tool-nav" aria-label="Outils EasyTools">
      <div className="tool-shortcuts">
        {shortcuts.map(({ tool, label }) => (
          <Link key={tool.id} href={tool.path} prefetch={false}
            aria-current={pathname === tool.path ? "page" : undefined}
            onNavigate={() => setOpenedOn(null)}>{label}</Link>
        ))}
      </div>
      <div className="tool-menu" ref={menu}
        onBlur={(event) => {
          if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpenedOn(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && expanded) {
            event.preventDefault();
            setOpenedOn(null);
            trigger.current?.focus();
          }
        }}>
        <button className="tool-menu-trigger" type="button" ref={trigger}
          aria-expanded={expanded} aria-controls="tool-directory"
          onClick={() => setOpenedOn(expanded ? null : pathname)}>
          Tous les outils <span aria-hidden="true" className="tool-chevron" />
        </button>
        <div className="tool-directory" id="tool-directory" hidden={!expanded}>
          {groups.map(({ title, items }) => (
            <div className="tool-group" key={title}>
              <p>{title}</p>
              <ul>
                {items.map(({ tool, label }) => (
                  <li key={tool.id}>
                    <Link href={tool.path} prefetch={false} aria-current={pathname === tool.path ? "page" : undefined}
                      onNavigate={() => {
                        setOpenedOn(null);
                        if (pathname === tool.path) trigger.current?.focus();
                      }}>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </nav>
  );
}
