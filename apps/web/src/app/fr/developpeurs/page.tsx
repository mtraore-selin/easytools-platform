import type { Metadata } from "next";
import { ToolCatalog } from "../../ToolCatalog";
import { toolModules } from "../../tool-directory";

export const metadata: Metadata = {
  title: { absolute: "Outils pour développeurs · EasyDev" },
  description: toolModules.dev.description,
};

export default function DeveloperCatalogPage() {
  return <ToolCatalog category="dev" />;
}
