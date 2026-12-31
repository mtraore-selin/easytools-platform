import type { Metadata } from "next";
import { ToolCatalog } from "../../ToolCatalog";
import { toolModules } from "../../tool-directory";

export const metadata: Metadata = {
  title: { absolute: "Outils pour les études · EasyStudent" },
  description: toolModules.student.description,
};

export default function StudentCatalogPage() {
  return <ToolCatalog category="student" />;
}
