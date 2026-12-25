import type { ComponentProps } from "react";

/** Plays a drawing again, from the corner of its sheet. The `aria-label` says which one. */
export function Again(props: ComponentProps<"button"> & { "aria-label": string }) {
  return (
    <button type="button" className="corner" {...props}>
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="M4.2 7.2A6.5 6.5 0 1 1 3.5 10M4 3.2v4.2h4.2" />
      </svg>
    </button>
  );
}
