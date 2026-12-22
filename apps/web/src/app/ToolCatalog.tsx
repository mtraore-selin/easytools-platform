import Link from "next/link";
import { toolModules } from "./tool-directory";

const imageToolIcons: Record<string, string> = {
  "compress-image": "M4 4l5 5m0-4v4H5m15 11-5-5m0 4v-4h4M15 5v4h4M9 19v-4H5",
  "resize-image": "M9 9 4 4m0 5V4h5m6 11 5 5m0-5v5h-5M9 15h6V9",
  "crop-image": "M7 3v14h14M3 7h14v14",
  "remove-image-background": "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5m3 1 4-5 3 3 2-2 2 4H7Z",
  "enhance-image": "M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z",
  "grayscale-image": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 0v18m0-4 5-5m-5 0 4-4",
  "orient-image": "M5 10a7 7 0 1 1 7 9M5 5v5h5",
  "images-to-pdf": "M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10l-7-7Zm0 0v7h7M8 16h8m-8 3h5",
};

function ImageToolIcon({ toolId }: { readonly toolId: string }) {
  return (
    <span className="catalog-tool-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d={imageToolIcons[toolId] ?? "M4 8h15m-4-4 4 4-4 4m5 4H5m4-4-4 4 4 4"} />
      </svg>
    </span>
  );
}

export function ToolCatalog({ category }: { readonly category: keyof typeof toolModules }) {
  const toolModule = toolModules[category];
  const isImage = category === "image";

  return (
    <main id="contenu" className={isImage ? "directory-page image-catalog" : "directory-page"}>
      <header className="directory-heading">
        <h1>{toolModule.title}</h1>
        <p>{toolModule.description}</p>
      </header>
      <div className={`catalog-grid catalog-grid--${category}`}>
        {toolModule.groups.map(({ title, items }, index) => (
          <section className={`module-card module-card--${category}`} aria-labelledby={`catalog-group-${index}`} key={title}>
            <h2 className={isImage ? "module-card-heading" : undefined} id={`catalog-group-${index}`}>{title}</h2>
            <ul className="directory-links">
              {items.map(({ tool, label }) => (
                <li key={tool.id}>
                  <Link href={tool.path} prefetch={false}>
                    {isImage ? <><ImageToolIcon toolId={tool.id} /><span className="catalog-tool-name">{label}</span></> : label}
                    <span aria-hidden="true">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
