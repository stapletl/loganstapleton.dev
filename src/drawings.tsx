import type { ReactNode, SVGProps } from "react";
import { Again } from "~/Again.tsx";

/** One pen stroke: a shape, when the pen starts it, and how long it takes (both in ms). */
type Stroke = { at: number; takes: number } & SVGProps<SVGPathElement>;

/** A sheet of tracing paper: the whole drawing in pale lines, and the same strokes inked over it in order. Then it can be inked again. */
function Sheet({ strokes, again, children }: { strokes: Stroke[]; again: string; children?: ReactNode }) {
  const done = Math.max(...strokes.map(({ at, takes }) => at + takes));
  const lines = (inked: boolean) =>
    strokes.map(({ at, takes, ...shape }, i) => (
      <path key={i} {...shape} {...(inked && { pathLength: 1, style: { animationDelay: `${at}ms`, animationDuration: `${takes}ms` } })} />
    ));
  return (
    <div className="sheet strokes">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        {children}
        <g className="pale">{lines(false)}</g>
        <g className="ink">{lines(true)}</g>
      </svg>
      <Again aria-label={again} style={{ animationDelay: `${done}ms` }} onClick={(event) => redraw(event.currentTarget.parentElement as Element)} />
    </div>
  );
}

/** Starts all of its animations over: the strokes, and the button that comes after them. */
function redraw(element: Element) {
  for (const animation of element.getAnimations({ subtree: true })) if (animation instanceof CSSAnimation) animation.play();
}

/** あ on practice paper, in its three strokes. */
export function Kana() {
  const pen = { strokeWidth: 8 };
  return (
    <Sheet
      again="Replay how あ is written"
      strokes={[
        { ...pen, d: "M52 64C74 65 102 61 128 54", at: 200, takes: 400 },
        { ...pen, d: "M88 34C83 72 83 114 95 148", at: 760, takes: 500 },
        { ...pen, d: "M116 76C108 108 82 148 61 148C44 148 44 126 62 109C84 89 122 83 142 100C164 119 152 153 110 163", at: 1440, takes: 1100 },
      ]}
    >
      <path className="guide" d="M100 0V200M0 100H200" />
    </Sheet>
  );
}
