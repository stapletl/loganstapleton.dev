import { useEffect, useRef } from "react";
import { Again } from "~/Again.tsx";
import { markup, viewBox } from "./flat.ts";
import { play } from "./play.ts";
import still from "./still.webp";

/** How the rental search demo finds a home, and how that home is made: from a request in plain words to a furnished model that turns. */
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
      <small className="credit" aria-hidden="true">
        Map: GSI Japan, MLIT, station_database
      </small>
      <p className="words" aria-hidden="true" />
      <Again aria-label="Replay how a home is found and made" hidden />
    </div>
  );
}
