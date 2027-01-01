import Link from "next/link";
import { DirectoryHeading } from "./DirectoryHeading";
import { ToolDiscovery } from "./ToolDiscovery";
import { ToolIcon } from "./ToolIcon";
import { toolModules } from "./tool-directory";

export default function HomePage() {
  return (
    <main id="contenu" className="directory-page tool-catalog tools-home">
      <DirectoryHeading title="Que voulez-vous faire ?" description="Travaillez sur vos documents, images, fichiers audio et vidéos directement dans votre navigateur." />
      <ToolDiscovery>
        <div className="module-grid">
          {(Object.keys(toolModules) as (keyof typeof toolModules)[]).map((id) => {
            const toolModule = toolModules[id];
            const shortcuts = toolModule.groups
              .flatMap(({ items }) => items)
              .filter(({ tool }) => toolModule.home.featured.includes(tool.id));
            return (
              <section className={`module-card module-tint--${id}`} aria-labelledby={`module-${id}`} key={id}>
                <div className="module-card-heading">
                  <ToolIcon toolId={`catalog-${id}`} category={id} />
                  <h2 id={`module-${id}`}>{toolModule.title}</h2>
                  <p>{toolModule.home.description}</p>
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
                  {toolModule.home.cta}<span aria-hidden="true">→</span>
                </Link>
              </section>
            );
          })}
        </div>
      </ToolDiscovery>
    </main>
  );
}
