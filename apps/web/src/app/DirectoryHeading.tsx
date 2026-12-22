import { ToolIcon } from "./ToolIcon";

export function DirectoryHeading({ title, description, category }: {
  readonly title: string;
  readonly description: string;
  readonly category?: "pdf" | "image";
}) {
  return (
    <header className={`directory-heading directory-heading--${category ?? "home"}`}>
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="directory-art" aria-hidden="true">
        <ToolIcon toolId={category === "image" ? "catalog-image" : "catalog-pdf"} category={category ?? "pdf"} />
      </div>
    </header>
  );
}
