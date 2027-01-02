import type { Metadata } from "next";
import { CalculatorWorkspace } from "../../../../features/calculator/CalculatorWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Calculatrice scientifique · EasyStudent" },
  description: "Saisissez une expression au clavier ou utilisez les touches de la calculatrice.",
};

export default function CalculatorPage() {
  return (
    <main id="contenu">
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">Calculatrice scientifique</h1>
        <p className="hero-copy">{metadata.description}</p>
      </section>
      <CalculatorWorkspace />
    </main>
  );
}
