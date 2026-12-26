import { ToolIcon } from "./ToolIcon";
import type { ToolManifestEntry } from "@easytools/tool-manifest";

export function DirectoryHeading({ title, description, category }: {
  readonly title: string;
  readonly description: string;
  readonly category?: ToolManifestEntry["category"];
}) {
  return (
    <header className={`directory-heading directory-heading--${category ?? "home"}`}>
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="directory-art" aria-hidden="true">
        <ToolIcon toolId={`catalog-${category ?? "pdf"}`} category={category ?? "pdf"} />
      </div>
    </header>
  );
}
