import type { Metadata } from "next";
import { ToolCatalog } from "../../ToolCatalog";
import { toolModules } from "../../tool-directory";

export const metadata: Metadata = {
  title: { absolute: "Audio et vidéo · EasyAudio" },
  description: toolModules.audio.description,
};

export default function AudioCatalogPage() {
  return <ToolCatalog category="audio" />;
}
