// Plays the story in its box: one clock for the search, the drawing on the page and the 3D scene in the worker.
import { flat, footprint, outlines } from "./flat.ts";
import { type Ground, map } from "./map.ts";
import { dip, type Pen } from "./pen.ts";
import type { FromScene, ToScene } from "./scene.worker.ts";
import { isDark, watchTheme } from "~/theme.ts";
import type { Colours } from "./scene.ts";
import { search } from "./search.ts";
import { AT, clamp, easeInOut, part, STEPS } from "./story.ts";

/** Phones have sharper screens than the 3D scene needs. */
const SHARPEST = 2;

/** For the 3D scene: `--ink` as the screen shows it, and plaster as linear light. */
const COLOURS: Record<"light" | "dark", Colours> = {
  light: { ink: [0.165, 0.263, 0.788], plaster: [0.86, 0.88, 0.94] },
  dark: { ink: [0.588, 0.659, 1], plaster: [0.02, 0.026, 0.05] },
};

/** Seconds in which the finished home makes way for the empty search. */
const LEAVE = 0.45;

/** Starts when the box comes into view, and returns what stops it for good. */
export function play(box: HTMLElement): () => void {
  const drawing = box.querySelector("svg") as SVGSVGElement;
  const words = box.querySelector(".words") as HTMLElement;
  const again = box.querySelector("button") as HTMLButtonElement;
  const still = box.querySelector(".still") as HTMLElement;
  const credit = box.querySelector(".credit") as HTMLElement;
  const draw = flat(drawing);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  let t = 0;
  let last = 0;
  let frame = 0;
  let started = false;
  let seen = false;
  let step = -1;
  /** What is left of the finished home when it plays again: 1 is all of it. */
  let left = 1;
  let stopped = false;
  let canvas: HTMLCanvasElement | undefined;
  let worker: Worker | undefined;
  let scene: "loading" | "ready" | "none" = "loading";
  /** The scene is still busy with the last picture. */
  let busy = false;
  let held: number | undefined;

  // ---- the search and its map ----
  const seek = document.createElement("canvas");
  seek.className = "seek";
  const pen = seek.getContext("2d") as Pen;
  let ground: "loading" | "none" | ReturnType<typeof map> = "loading";
  let request: ReturnType<typeof search> | undefined;
  /** Lines break where they do in the page's own font, so it waits for that. Should it not come, the next font will do. */
  const prepare = async () => {
    dip(pen, box);
    await Promise.allSettled([500, 700].map((weight) => document.fonts.load(`${weight} 16px ${pen.family}`, "¥")));
    if (stopped) return;
    fitSeek();
    request = search(pen);
    drawing.before(seek);
    const found = await import("./ground.json").then((file) => file.default as Ground, () => undefined);
    ground = found ? map(found, footprint) : "none";
  };
  const fitSeek = () => {
    seek.width = seek.height = Math.round(box.clientWidth * devicePixelRatio);
    pen.foot = (1000 * credit.offsetTop) / box.clientHeight;
    drawSeek();
  };
  const drawSeek = () => {
    // When it plays again, it starts below the finished home that fades out.
    const now = left < 1 ? 0 : t;
    const shown = left < 1 ? 1 - easeInOut(left) : Number(now < AT.rooms + 0.2);
    seek.style.opacity = String(shown);
    if (!request || !shown) return;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, seek.width, seek.height);
    pen.scale(seek.width / 1000, seek.width / 1000);
    if (typeof ground === "function") ground(pen, now);
    if (now < AT.pick + 2) request(pen, now);
  };

  // ---- the 3D scene ----
  const tell = (message: ToScene, transfer: Transferable[] = []) => worker?.postMessage(message, transfer);
  const giveUp = () => {
    scene = "none";
    worker?.terminate();
    worker = undefined;
    canvas?.remove();
  };
  const size = () => Math.round(box.clientWidth * Math.min(devicePixelRatio, SHARPEST));
  const colours = () => COLOURS[isDark() ? "dark" : "light"];
  const load = async () => {
    if (!("transferControlToOffscreen" in HTMLCanvasElement.prototype)) return giveUp();
    // Only a page can turn SVG into pixels, so the worker gets the drawing of the furniture as a bitmap.
    const image = new Image();
    image.src = `data:image/svg+xml,${encodeURIComponent(outlines)}`;
    await image.decode();
    const bitmap = await createImageBitmap(image);
    if (stopped) return;
    canvas = document.createElement("canvas");
    drawing.after(canvas);
    worker = new Worker(new URL("./scene.worker.ts", import.meta.url), { type: "module" });
    worker.onerror = giveUp;
    worker.onmessage = ({ data }: MessageEvent<FromScene>) => {
      if (data === "failed") giveUp();
      else if (data === "ready") scene = "ready";
      else busy = false;
    };
    const offscreen = canvas.transferControlToOffscreen();
    tell({ canvas: offscreen, outlines: bitmap, size: size(), colours: colours() }, [offscreen, bitmap]);
  };

  // ---- one moment ----
  const show = (dt: number) => {
    drawSeek();
    const solid = part(t, AT.solid, 0.5);
    if (solid < 1) draw(t);
    box.toggleAttribute("data-solid", solid > 0);
    const from = canvas && scene === "ready" ? canvas : undefined;
    const home = easeInOut(left);
    if (from) from.style.opacity = String(easeInOut(solid) * home);
    still.style.opacity = String(home);
    drawing.style.opacity = String(1 - (from || scene === "none" ? easeInOut(part(t, AT.solid + 0.2, 0.5)) * home : 0));
    box.toggleAttribute("data-still", scene === "none" && solid > 0);
    // The scene also gets the moment before it can be seen, so that nothing old is in it when it fades in.
    if (from && !busy && t > AT.solid - 0.3) {
      busy = true;
      tell({ t, dt });
    }

    const now = STEPS.findLastIndex((s) => t >= s.from);
    const next = STEPS[now + 1]?.from ?? AT.done + 0.4;
    if (now !== step) {
      step = now;
      words.textContent = "";
    }
    const said = STEPS[now]?.words ?? "";
    const text = typeof said === "string" ? said : said(t);
    if (words.textContent !== text) words.textContent = text;
    words.style.opacity = now < 0 ? "0" : String(clamp(Math.min((t - STEPS[now].from) / 0.25, (next - t) / 0.2)));
    credit.style.opacity = String(Math.min(part(t, AT.map + 0.3, 0.5), 1 - part(t, AT.rooms - 0.9, 0.4)));
    again.hidden = t < AT.done + 0.4 || left < 1;
  };
  const run = (now: number) => {
    // A slow frame, or a tab that was away, must not make the story jump.
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    t += dt;
    if (left < 1) {
      left -= dt / LEAVE;
      if (left <= 0) [t, left] = [0, 1];
    }
    // The request waits for its letters, and the filters for the map. Without a map, the plan comes right after them.
    if (!request) t = 0;
    if (ground === "loading") t = Math.min(t, AT.map);
    if (ground === "none" && t > AT.map) t = Math.max(t, AT.rooms);
    // The flat plan waits for the scene, if that is not there yet.
    if (scene === "loading") t = Math.min(t, AT.solid);
    // The still picture shows the finished home, so the steps in between have nothing to tell.
    if (scene === "none" && t > AT.solid + 0.8) t = Math.max(t, AT.light);
    show(dt);
    // With a still picture at the end, there is nothing left to move.
    frame = scene === "none" && t > AT.done + 1 && left === 1 ? 0 : requestAnimationFrame(run);
  };
  const go = () => {
    if (frame || !started || !seen || held !== undefined) return;
    last = performance.now();
    frame = requestAnimationFrame(run);
  };
  const pause = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  // ---- when ----
  const start = () => {
    if (started || calm.matches) return;
    started = true;
    prepare();
    load().catch(giveUp);
  };
  const watch = new IntersectionObserver(
    ([{ isIntersecting, intersectionRatio }]) => {
      seen = isIntersecting;
      if (intersectionRatio >= 0.5) start();
      if (seen) go();
      else pause();
    },
    { threshold: [0, 0.5] },
  );
  watch.observe(box);
  const fit = new ResizeObserver(() => {
    tell({ size: size() });
    if (request) fitSeek();
  });
  fit.observe(box);
  const unwatch = watchTheme(() => {
    tell({ colours: colours() });
    dip(pen, box);
    drawSeek();
  });
  const restart = () => {
    draw(0);
    left = 0.999;
    go();
  };
  again.addEventListener("click", restart);
  // Someone who turns motion off while it plays gets the still picture (styles.css) and no more work.
  const settle = () => {
    if (!calm.matches) return;
    pause();
    words.textContent = "";
    giveUp();
  };
  calm.addEventListener("change", settle);

  // While developing: `story(36)` shows that moment and stays there, `story()` goes on.
  if (import.meta.env.DEV)
    Object.assign(window, {
      story: async (at?: number) => {
        pause();
        held = at;
        if (at === undefined) return go();
        while (scene === "loading" || ground === "loading") await new Promise((done) => setTimeout(done, 50));
        while (busy) await new Promise((done) => setTimeout(done, 5));
        t = at;
        show(0);
        while (busy) await new Promise((done) => setTimeout(done, 5));
      },
    });

  return () => {
    stopped = true;
    pause();
    worker?.terminate();
    canvas?.remove();
    seek.remove();
    watch.disconnect();
    fit.disconnect();
    unwatch();
    calm.removeEventListener("change", settle);
    again.removeEventListener("click", restart);
  };
}
