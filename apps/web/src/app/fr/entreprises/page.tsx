import type { Metadata } from "next";
import { ToolCatalog } from "../../ToolCatalog";
import { toolModules } from "../../tool-directory";

export const metadata: Metadata = {
  title: { absolute: "Outils professionnels · EasyBusiness" },
  description: toolModules.business.description,
};

export default function BusinessPage() {
  return <ToolCatalog category="business" />;
}
