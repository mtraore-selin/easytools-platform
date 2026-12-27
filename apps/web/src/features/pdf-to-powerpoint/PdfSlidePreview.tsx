import { SlideNavigation } from "../presentation-shared/SlideNavigation";
import { slideHeight, slideWidth, type PdfSlide, type SlideBox } from "./slide-layout";

function position(box: SlideBox) {
  return {
    left: `${box.x / slideWidth * 100}%`,
    top: `${box.y / slideHeight * 100}%`,
    width: `${box.w / slideWidth * 100}%`,
    height: `${box.h / slideHeight * 100}%`,
  };
}

export function PdfSlidePreview({ slides, index, onChange }: {
  readonly slides: readonly PdfSlide[];
  readonly index: number;
  readonly onChange: (index: number) => void;
}) {
  const slide = slides[index];
  return (
    <section className="pdf-slide-preview" aria-labelledby="pdf-slide-preview-title">
      <h3 id="pdf-slide-preview-title">Aperçu de la présentation</h3>
      <SlideNavigation index={index} count={slides.length} onChange={onChange} />
      <div className="pdf-slide-frame" aria-live="polite">
        {slide.kind === "image" && (
          // eslint-disable-next-line @next/next/no-img-element -- Local PNG generated from the selected PDF.
          <img src={slide.data} alt={`Page ${index + 1} du PDF`} style={position(slide.page)} />
        )}
        {slide.kind === "text" && (
          <>
            <div className="pdf-slide-paper" style={position(slide.page)} aria-hidden="true" />
            {slide.boxes.map((box, boxIndex) => (
              <p key={boxIndex} style={position(box)} dir="auto">
                {box.runs.map((run, runIndex) => (
                  <span key={runIndex} style={{
                    fontFamily: run.font ? `"${run.font.replaceAll('"', "")}", Arial, sans-serif` : undefined,
                    fontSize: `${run.size / (slideWidth * 72) * 100}cqw`,
                    color: run.color ? `#${run.color}` : undefined,
                    backgroundColor: run.shading ? `#${run.shading}` : undefined,
                    fontWeight: run.bold ? 700 : 400,
                    fontStyle: run.italic ? "italic" : "normal",
                    verticalAlign: run.script === "subscript" ? "sub" : run.script === "superscript" ? "super" : undefined,
                  }}>{run.text}</span>
                ))}
              </p>
            ))}
          </>
        )}
      </div>
      {slide.kind === "blank" && <p className="muted">Aucun texte sélectionnable sur cette page.</p>}
    </section>
  );
}
