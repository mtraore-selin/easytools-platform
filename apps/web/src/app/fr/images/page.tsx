import type { Metadata } from "next";
import { ToolCatalog } from "../../ToolCatalog";
import { toolModules } from "../../tool-directory";

export const metadata: Metadata = {
  title: { absolute: "Outils image · EasyImage" },
  description: toolModules.image.description,
};

export default function ImageCatalogPage() {
  return <ToolCatalog category="image" />;
}
