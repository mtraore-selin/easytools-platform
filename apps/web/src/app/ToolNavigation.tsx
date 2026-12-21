"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getModuleCategory, getToolShortcuts, toolModules } from "./tool-directory";

export function ToolNavigation() {
  const pathname = usePathname();
  const category = getModuleCategory(pathname);
  const toolModule = category ? toolModules[category] : undefined;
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

  if (!toolModule || pathname === toolModule.path) return null;

  return (
    <nav className="tool-nav" aria-label={toolModule.title}>
      <div className="tool-shortcuts">
        {getToolShortcuts(toolModule).map(({ tool, shortcut }) => (
          <Link key={tool.id} href={tool.path} prefetch={false}
            aria-current={pathname === tool.path ? "page" : undefined}
            onNavigate={() => setOpenedOn(null)}>{shortcut}</Link>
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
          {toolModule.title} <span aria-hidden="true" className="tool-chevron" />
        </button>
        <div className={`tool-directory tool-directory--${category}`} id="tool-directory" hidden={!expanded}>
          {toolModule.groups.map(({ title, items }) => (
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
