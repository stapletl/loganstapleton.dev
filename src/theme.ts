// Light or dark: what the visitor chose, or else what their system says.

const DARK = "(prefers-color-scheme: dark)";

/** Goes in the head, so that a choice from last time is there before anything is painted. */
export const RESTORE = `try{const t=localStorage.theme;if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}`;

export function isDark() {
  const chosen = document.documentElement.dataset.theme;
  return chosen ? chosen === "dark" : matchMedia(DARK).matches;
}

/** Calls `changed` after every change, and returns what stops that. */
export function watchTheme(changed: () => void): () => void {
  const system = matchMedia(DARK);
  const choice = new MutationObserver(changed);
  system.addEventListener("change", changed);
  choice.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => {
    system.removeEventListener("change", changed);
    choice.disconnect();
  };
}

function swap() {
  const { dataset } = document.documentElement;
  const next = isDark() ? "light" : "dark";
  // Back to what the system says is no longer a choice, so that the page follows the system again.
  const own = matchMedia(DARK).matches ? "dark" : "light";
  if (next === own) delete dataset.theme;
  else dataset.theme = next;
  try {
    if (next === own) localStorage.removeItem("theme");
    else localStorage.theme = next;
  } catch {
    // Without storage, the choice lasts until the page closes.
  }
}

/** Swaps light and dark. The new one opens as a circle around `button` (see styles.css), like the theme toggler of Magic UI. */
export function toggleTheme(button: Element) {
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return swap();
  const { left, top, width, height } = button.getBoundingClientRect();
  const [x, y] = [left + width / 2, top + height / 2];
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  // In per cent of the picture, because Chrome gets pixels wrong on some screens. A radius is relative to the diagonal over √2.
  const { style } = document.documentElement;
  style.setProperty("--reveal-at", `${(x / innerWidth) * 100}% ${(y / innerHeight) * 100}%`);
  style.setProperty("--reveal-far", `${(far / Math.hypot(innerWidth, innerHeight)) * Math.SQRT2 * 100}%`);
  document.startViewTransition(swap);
}
