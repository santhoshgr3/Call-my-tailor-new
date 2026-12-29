import { measureArt, type ArtView } from "@/lib/staff/measure-art";

/** Body drawing with the measuring line. `picture` is "view|marks" from the catalog (fixed text in our own code). */
export function MeasureDiagram({ picture, className = "" }: { picture: string; className?: string }) {
  const [view, marks = ""] = picture.split("|");
  const { box, html } = measureArt(view as ArtView, marks);
  return <svg viewBox={box} className={className} aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
}
