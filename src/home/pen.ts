// What the search and its map are drawn with. Everything is in thousandths of the picture's width.

/** The colours of the page, as the canvas takes them. */
const NAMES = ["ink", "paper", "muted", "text", "pale", "field", "water", "rail", "street"] as const;
/** `foot` is where the words below the picture begin. */
export type Pen = CanvasRenderingContext2D & { colour: Record<(typeof NAMES)[number], string>; family: string; foot: number };

/** Looks up what the CSS variables are right now, in light or dark. */
export function dip(pen: Pen, box: HTMLElement) {
  const probe = document.createElement("i");
  box.append(probe);
  const now = getComputedStyle(probe);
  pen.family = now.fontFamily;
  pen.colour = Object.fromEntries(
    NAMES.map((name) => {
      probe.style.color = `var(--${name})`;
      return [name, now.color];
    }),
  ) as Pen["colour"];
  probe.remove();
}

/** Draws something with a share of the ink, and nothing at all without any. */
export function faded(pen: Pen, alpha: number, draw: () => void) {
  if (alpha <= 0) return;
  const before = pen.globalAlpha;
  pen.globalAlpha = before * Math.min(1, alpha);
  draw();
  pen.globalAlpha = before;
}
export const font = (pen: Pen, size: number, weight = 500) => {
  pen.font = `${weight} ${size}px ${pen.family}`;
};
export function disc(pen: Pen, x: number, y: number, r: number) {
  pen.moveTo(x + r, y);
  pen.arc(x, y, Math.max(0, r), 0, 2 * Math.PI);
}
/** Words that can be read on top of lines. */
export function label(pen: Pen, words: string, x: number, y: number) {
  pen.strokeStyle = pen.colour.paper;
  pen.lineWidth = 12;
  pen.strokeText(words, x, y);
  pen.fillText(words, x, y);
}
