import "@fontsource/zen-kaku-gothic-new/latin-500.css";
import "@fontsource/zen-kaku-gothic-new/latin-700.css";
import medium from "@fontsource/zen-kaku-gothic-new/files/zen-kaku-gothic-new-latin-500-normal.woff2?url";
import bold from "@fontsource/zen-kaku-gothic-new/files/zen-kaku-gothic-new-latin-700-normal.woff2?url";
import { createRootRoute, HeadContent, Outlet, ScriptOnce, Scripts } from "@tanstack/react-router";
import type { ReactNode } from "react";
import "~/styles.css";
import { RESTORE } from "~/theme.ts";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "color-scheme", content: "light dark" },
      { title: "Logan Stapleton" },
    ],
    links: [
      // The .ico is for browsers that can't show an SVG here. With its size given, the others choose the SVG.
      { rel: "icon", href: "/favicon.ico", sizes: "32x32" },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      ...[medium, bold].map((href) => ({ rel: "preload", href, as: "font", type: "font/woff2", crossOrigin: "anonymous" as const })),
    ],
  }),
  shellComponent: Document,
  component: Outlet,
  notFoundComponent: NotFound,
});

function Document({ children }: { children: ReactNode }) {
  return (
    // The script in the head may already have set a theme on this element.
    <html lang="en" suppressHydrationWarning>
      <head>
        <ScriptOnce>{RESTORE}</ScriptOnce>
        <HeadContent />
        <noscript>
          <style>{"button { display: none }"}</style>
        </noscript>
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function NotFound() {
  return (
    <main>
      <header>
        <h1>Page not found</h1>
        <p>
          <a href="/">Go to the home page</a>
        </p>
      </header>
    </main>
  );
}
