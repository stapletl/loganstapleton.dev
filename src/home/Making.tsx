import { useEffect, useRef } from "react";
import { Again } from "~/Again.tsx";
import { markup, viewBox } from "./flat.ts";
import { play } from "./play.ts";
import still from "./still.webp";

/** How a home in the rental search demo is made, from rectangles to a furnished model that turns. */
export function Making() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => (box.current ? play(box.current) : undefined), []);
  return (
    <div ref={box} className="sheet making">
      <svg viewBox={viewBox} aria-hidden="true" dangerouslySetInnerHTML={{ __html: markup }} />
      {/* For browsers without 3D, without scripts, or set to less motion. Hidden, it is never loaded. */}
      <img className="still" src={still} alt="" width="1000" height="1000" loading="lazy" />
      <noscript>
        <style>{".making svg { display: none } .making .still { display: block }"}</style>
      </noscript>
      <p className="words" aria-hidden="true" />
      <Again aria-label="Replay how the home is made" hidden />
    </div>
  );
}
