import type { Metadata } from "next";
import { ToolCatalog } from "../../ToolCatalog";
import { toolModules } from "../../tool-directory";

export const metadata: Metadata = {
  title: { absolute: "Convertir des documents · EasyConvert" },
  description: toolModules.convert.description,
};

export default function ConvertCatalogPage() {
  return <ToolCatalog category="convert" />;
}
