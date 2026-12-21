import type { Metadata } from "next";
import { ToolCatalog } from "../../ToolCatalog";
import { toolModules } from "../../tool-directory";

export const metadata: Metadata = {
  title: { absolute: "Outils PDF · EasyPDF" },
  description: toolModules.pdf.description,
};

export default function PdfCatalogPage() {
  return <ToolCatalog category="pdf" />;
}
