import { toggleTheme } from "~/theme.ts";

/** Shows a moon in the light and a sun in the dark. The styles pick which, so it is right before any script runs. */
export function ThemeToggle() {
  return (
    <button type="button" className="theme" aria-label="Switch between light and dark" onClick={(event) => toggleTheme(event.currentTarget)}>
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path className="moon" d="M17 11.2A7.1 7.1 0 1 1 8.8 3a5.6 5.6 0 0 0 8.2 8.2z" />
        <path className="sun" d="M10 6.7a3.3 3.3 0 1 0 0 6.6a3.3 3.3 0 1 0 0-6.6zM10 1.8v1.6M10 16.6v1.6M1.8 10h1.6M16.6 10h1.6M4.2 4.2l1.1 1.1M14.7 14.7l1.1 1.1M4.2 15.8l1.1-1.1M14.7 5.3l1.1-1.1" />
      </svg>
    </button>
  );
}
