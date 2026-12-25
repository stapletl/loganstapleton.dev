import { createFileRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Kana } from "~/drawings.tsx";
import { Making } from "~/home/Making.tsx";
import { ThemeToggle } from "~/ThemeToggle.tsx";

const SITE = "https://loganstapleton.dev/";
const TITLE = "Logan Stapleton";
const DESCRIPTION = "Software engineer. I like to learn and build cool stuff.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: TITLE },
      { property: "og:locale", content: "en_US" },
      { property: "og:url", content: SITE },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:image", content: `${SITE}og.png` },
      { property: "og:image:type", content: "image/png" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Logan Stapleton, software engineer, beside a furnished 3D home and the hiragana あ" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: SITE }],
  }),
  component: Home,
});

function Home() {
  return (
    <main>
      <header>
        <h1>{TITLE}</h1>
        <ThemeToggle />
        <p>{DESCRIPTION}</p>
        <nav>
          <a href="https://github.com/stapletl">GitHub</a>
          <a href="https://www.linkedin.com/in/stapletonlogan/">LinkedIn</a>
        </nav>
      </header>
      <Project title="Tokyo Rental Search" href="https://tokyo-rental-search.loganstapleton.dev/" drawing={<Making />}>
        <p>Describe the home you want, and AI turns your words into filters. A prototype with 1,500 made-up homes, each with a floor plan and a 3D view.</p>
        <a href="https://github.com/stapletl/tokyo-rental-search">Source on GitHub</a>
      </Project>
      <Project title="Nihongo Cards" href="https://nihongo-cards.com/" drawing={<Kana />}>
        <p>Learn hiragana and katakana with stroke order, flashcards and quizzes. No account needed.</p>
        <a href="https://github.com/stapletl/nihongo-cards">Source on GitHub</a>
      </Project>
    </main>
  );
}

function Project({ title, href, drawing, children }: { title: string; href: string; drawing: ReactNode; children: ReactNode }) {
  return (
    <article>
      <div className="drawing">
        {drawing}
        {/* The title is the same link, so keyboards and screen readers only need that one. */}
        <a href={href} tabIndex={-1} aria-hidden="true" />
      </div>
      <div className="about">
        <h2>
          <a href={href}>{title}</a>
        </h2>
        {children}
      </div>
    </article>
  );
}
