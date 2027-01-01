import type { ToolManifestEntry } from "./index";

type MediaOutput = "mp3" | "mp4" | "gif";
const maxFileBytes = 50 * 1024 * 1024;
const videoExtensions = ["mp4", "mov", "avi", "webm", "m4v", "mkv"];
const videoTypes = ["video/mp4", "video/quicktime", "video/x-msvideo", "video/webm", "video/x-matroska"];

function mediaTool(
  slug: string, label: string, extensions: readonly string[], acceptedMimeTypes: readonly string[], output: MediaOutput,
) {
  return {
    id: slug,
    slug,
    label,
    category: "audio",
    path: `/fr/audio/${slug}`,
    executionMode: "local",
    extensions,
    acceptedMimeTypes,
    output,
    limits: { maxFiles: 1, maxFileBytes, maxTotalBytes: maxFileBytes },
    privacy: { uploadsFiles: false, messageKey: "tools.media.privacy.local" },
  } as const satisfies ToolManifestEntry & {
    slug: string; label: string; extensions: readonly string[]; output: MediaOutput;
  };
}

export const mediaTools = [
  mediaTool("mp4-en-mp3", "Convertir un MP4 en MP3", ["mp4", "m4v"], ["video/mp4"], "mp3"),
  mediaTool("mov-en-mp4", "Convertir un MOV en MP4", ["mov"], ["video/quicktime"], "mp4"),
  mediaTool("avi-en-mp4", "Convertir un AVI en MP4", ["avi"], ["video/x-msvideo"], "mp4"),
  mediaTool("webm-en-mp4", "Convertir un WebM en MP4", ["webm"], ["video/webm"], "mp4"),
  mediaTool("extraire-audio", "Extraire l’audio d’une vidéo", videoExtensions, videoTypes, "mp3"),
  mediaTool("wav-en-mp3", "Convertir un WAV en MP3", ["wav"], ["audio/wav", "audio/x-wav"], "mp3"),
  mediaTool("video-en-gif", "Convertir une vidéo en GIF", videoExtensions, videoTypes, "gif"),
];

export type MediaTool = typeof mediaTools[number];
