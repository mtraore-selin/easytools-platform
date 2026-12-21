import Link from "next/link";
import { getToolShortcuts, toolModules } from "./tool-directory";

export default function HomePage() {
  return (
    <main id="contenu" className="directory-page">
      <header className="directory-heading">
        <h1>Que voulez-vous faire&nbsp;?</h1>
      </header>
      <div className="module-grid">
        {Object.entries(toolModules).map(([id, toolModule]) => (
          <section className={`module-card module-card--${id}`} aria-labelledby={`module-${id}`} key={id}>
            <div className="module-card-heading">
              <p>{toolModule.name}</p>
              <h2 id={`module-${id}`}>{toolModule.title}</h2>
              <p>{toolModule.description}</p>
            </div>
            <ul className="directory-links">
              {getToolShortcuts(toolModule).map(({ tool, label }) => (
                <li key={tool.id}>
                  <Link href={tool.path} prefetch={false}>{label}<span aria-hidden="true">→</span></Link>
                </li>
              ))}
            </ul>
            <Link className="module-cta" href={toolModule.path}>
              {id === "pdf" ? "Voir les outils PDF" : "Voir les outils image"}<span aria-hidden="true">→</span>
            </Link>
          </section>
        ))}
      </div>
    </main>
  );
}
