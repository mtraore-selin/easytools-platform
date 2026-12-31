import type { Metadata } from "next";
import { SpeechWorkspace } from "../../../../features/text-to-audio/SpeechWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Convertir du texte en audio · EasyAudio" },
  description: "Écoutez votre texte en français ou en anglais et téléchargez-le en WAV.",
};

export default function TextToAudioPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Convertir du texte en audio</h1>
        <p className="hero-copy">Saisissez un texte, choisissez sa langue et générez une lecture en WAV.</p>
      </section>
      <SpeechWorkspace />
    </main>
  );
}
