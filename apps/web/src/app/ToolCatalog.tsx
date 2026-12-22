import Link from "next/link";
import { ToolDiscovery } from "./ToolDiscovery";
import { ToolIcon } from "./ToolIcon";
import { toolModules } from "./tool-directory";

export function ToolCatalog({ category }: { readonly category: keyof typeof toolModules }) {
  const toolModule = toolModules[category];

  return (
    <main id="contenu" className="directory-page tool-catalog">
      <header className="directory-heading">
        <h1>{toolModule.title}</h1>
        <p>{toolModule.description}</p>
      </header>
      <ToolDiscovery category={category}>
        <div className="catalog-grid">
          {toolModule.groups.map(({ title, items }, index) => (
            <section className={`module-card module-tint--${category}`} aria-labelledby={`catalog-group-${index}`} key={title}>
              <h2 className="module-card-heading" id={`catalog-group-${index}`}>{title}</h2>
              <ul className="directory-links">
                {items.map(({ tool, label }) => (
                  <li key={tool.id}>
                    <Link href={tool.path} prefetch={false}>
                      <ToolIcon toolId={tool.id} category={category} />
                      <span className="catalog-tool-name">{label}</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </ToolDiscovery>
    </main>
  );
}
