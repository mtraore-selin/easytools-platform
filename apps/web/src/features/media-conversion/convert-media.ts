import type { MediaTool } from "@easytools/tool-manifest";

export const mediaOutputTypes = {
  mp3: "audio/mpeg",
  mp4: "video/mp4",
  gif: "image/gif",
} as const;

const outputArgs = {
  mp3: ["-map", "0:a:0", "-vn", "-c:a", "libmp3lame", "-b:a", "192k"],
  mp4: [
    "-map", "0:v:0", "-map", "0:a:0?", "-vf", "scale=ceil(iw/2)*2:ceil(ih/2)*2",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart",
  ],
  gif: [
    "-an", "-filter_complex",
    "fps=10,scale=min(480\\,iw):-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse",
    "-loop", "0",
  ],
} as const;

export async function convertMedia(
  file: File,
  tool: MediaTool,
  signal: AbortSignal,
  onProgress: (progress: number | null) => void,
): Promise<Blob> {
  signal.throwIfAborted();
  const root = new URL("/media/ffmpeg/", window.location.origin);
  const moduleUrl = new URL("classes.js", root).href;
  const { FFmpeg }: typeof import("@ffmpeg/ffmpeg") = await import(/* turbopackIgnore: true */ moduleUrl);
  signal.throwIfAborted();
  const ffmpeg = new FFmpeg();
  const options = { signal };
  const input = `input.${file.name.split(".").at(-1)?.toLowerCase()}`;
  const output = `output.${tool.output}`;
  const cancel = () => ffmpeg.terminate();
  const timeout = window.setTimeout(cancel, 180_000);
  signal.addEventListener("abort", cancel, { once: true });
  try {
    await ffmpeg.load({
      classWorkerURL: new URL("worker.js", root).href,
      coreURL: new URL("ffmpeg-core.js", root).href,
      wasmURL: new URL("ffmpeg-core.wasm", root).href,
    }, options);
    const bytes = new Uint8Array(await file.arrayBuffer());
    signal.throwIfAborted();
    await ffmpeg.writeFile(input, bytes, options);
    onProgress(null);
    if (tool.output !== "gif") {
      ffmpeg.on("progress", ({ progress }) => {
        if (Number.isFinite(progress) && progress >= 0) onProgress(Math.min(99, Math.round(progress * 100)));
      });
    }
    const code = await ffmpeg.exec([
      "-protocol_whitelist", "file", ...(tool.output === "gif" ? ["-t", "15"] : []),
      "-i", input, "-map_metadata", "-1", "-map_chapters", "-1",
      ...outputArgs[tool.output], output,
    ], -1, options);
    if (code !== 0) {
      throw new Error(tool.output === "mp3"
        ? "Impossible de convertir ce fichier. Vérifiez qu’il contient une piste audio lisible."
        : "Impossible de convertir cette vidéo. Choisissez un fichier vidéo lisible.");
    }
    const data = await ffmpeg.readFile(output, "binary", options);
    if (typeof data === "string" || !data.length) throw new Error("Le moteur n’a produit aucun fichier.");
    return new Blob([new Uint8Array(data)], { type: mediaOutputTypes[tool.output] });
  } finally {
    window.clearTimeout(timeout);
    signal.removeEventListener("abort", cancel);
    ffmpeg.terminate();
  }
}
