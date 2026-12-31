import { mediaTools } from "@easytools/tool-manifest";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MediaWorkspace } from "../../../../features/media-conversion/MediaWorkspace";

type Props = { params: Promise<{ outil: string }> };
export const dynamicParams = false;

export function generateStaticParams() {
  return mediaTools.map(({ slug }) => ({ outil: slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { outil } = await params;
  const tool = mediaTools.find(({ slug }) => slug === outil);
  if (!tool) notFound();
  return { title: { absolute: `${tool.label} · EasyAudio` } };
}

export default async function MediaToolPage({ params }: Props) {
  const { outil } = await params;
  const tool = mediaTools.find(({ slug }) => slug === outil);
  if (!tool) notFound();
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">{tool.label}</h1>
        <p className="hero-copy">Importez votre fichier et téléchargez le résultat. La conversion se fait dans votre navigateur.</p>
      </section>
      <MediaWorkspace tool={tool} />
    </main>
  );
}
