import Link from "next/link";
import { toolModules } from "./tool-directory";

export function ToolCatalog({ category }: { readonly category: keyof typeof toolModules }) {
  const toolModule = toolModules[category];

  return (
    <main id="contenu" className="directory-page">
      <header className="directory-heading">
        <h1>{toolModule.title}</h1>
        <p>{toolModule.description}</p>
      </header>
      <div className={`catalog-grid catalog-grid--${category}`}>
        {toolModule.groups.map(({ title, items }, index) => (
          <section className={`module-card module-card--${category}`} aria-labelledby={`catalog-group-${index}`} key={title}>
            <h2 id={`catalog-group-${index}`}>{title}</h2>
            <ul className="directory-links">
              {items.map(({ tool, label }) => (
                <li key={tool.id}>
                  <Link href={tool.path} prefetch={false}>{label}<span aria-hidden="true">→</span></Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
