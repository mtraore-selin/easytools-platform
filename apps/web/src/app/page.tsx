import Link from "next/link";
import { DirectoryHeading } from "./DirectoryHeading";
import { ToolDiscovery } from "./ToolDiscovery";
import { ToolIcon } from "./ToolIcon";
import { getToolShortcuts, toolModules } from "./tool-directory";

export default function HomePage() {
  return (
    <main id="contenu" className="directory-page tool-catalog tools-home">
      <DirectoryHeading title="Que voulez-vous faire ?" description="Modifiez vos PDF et vos images directement dans votre navigateur." />
      <ToolDiscovery>
        <div className="module-grid">
          {(["pdf", "image"] as const).map((id) => {
            const toolModule = toolModules[id];
            const shortcuts = id === "pdf" ? getToolShortcuts(toolModule) : toolModule.groups
              .flatMap(({ items }) => items)
              .filter(({ tool }) => ["compress-image", "crop-image", "heic-to-jpg"].includes(tool.id));
            return (
              <section className={`module-card module-tint--${id}`} aria-labelledby={`module-${id}`} key={id}>
                <div className="module-card-heading">
                  <ToolIcon toolId={`catalog-${id}`} category={id} />
                  <h2 id={`module-${id}`}>{toolModule.title}</h2>
                  <p>{id === "pdf" ? "Fusionnez, signez et compressez vos PDF." : "Retouchez et convertissez vos images."}</p>
                </div>
                <ul className="directory-links">
                  {shortcuts.map(({ tool, label }) => (
                    <li key={tool.id}>
                      <Link href={tool.path} prefetch={false}>
                        <ToolIcon toolId={tool.id} category={id} />
                        <span className="catalog-tool-name">{label}</span>
                        <span aria-hidden="true">→</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link className="module-cta" href={toolModule.path}>
                  {id === "pdf" ? "Voir les outils PDF" : "Voir les outils image"}<span aria-hidden="true">→</span>
                </Link>
              </section>
            );
          })}
        </div>
      </ToolDiscovery>
    </main>
  );
}
