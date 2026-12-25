// Runs the 3D scene off the page's own thread, so that building the home and its shaders never makes the drawing stutter.
import { build } from "./build.ts";
import { type Colours, Scene } from "./scene.ts";

export type ToScene = { canvas: OffscreenCanvas; outlines: ImageBitmap; size: number; colours: Colours } | { size: number } | { colours: Colours } | { t: number; dt: number };
export type FromScene = "ready" | "drawn" | "failed";

const say = (message: FromScene) => postMessage(message);
let scene: Scene | undefined;
let size = 0;
/** Share of the full resolution. It goes down when pictures take too long, and back up when there is time. */
let share = 1;
let last = 0;
const recent: number[] = [];

function pace(now: number) {
  const gap = now - last;
  last = now;
  if (gap > 400) recent.length = 0;
  else recent.push(gap);
  if (recent.length < 14) return;
  const each = recent.reduce((a, b) => a + b, 0) / recent.length;
  recent.length = 0;
  const next = each > 34 ? Math.max(0.5, share * 0.8) : each < 13 ? Math.min(1, share * 1.12) : share;
  if (next === share) return;
  share = next;
  scene?.resize(Math.round(size * share));
}

onmessage = ({ data }: MessageEvent<ToScene>) => {
  try {
    if ("canvas" in data) {
      data.canvas.addEventListener("webglcontextlost", () => say("failed"));
      scene = new Scene(data.canvas, build(), data.outlines);
    }
    if ("size" in data) {
      size = data.size;
      scene?.resize(Math.round(size * share));
    }
    if ("colours" in data) scene?.colours(data.colours);
    if ("canvas" in data) {
      // Everything at once, so that all shaders and shapes are on the graphics card before anybody looks.
      scene?.draw(99, 0);
      scene?.draw(0, 0);
      say("ready");
    }
    if ("t" in data) {
      if (data.dt) pace(performance.now());
      scene?.draw(data.t, data.dt);
      say("drawn");
    }
  } catch (error) {
    console.error(error);
    say("failed");
  }
};
