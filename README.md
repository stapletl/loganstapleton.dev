# loganstapleton.dev

My portfolio: one page, built with [TanStack Start](https://tanstack.com/start) and served by Cloudflare Workers.

```
npm install
npm run dev
```

- `src/routes/index.tsx`: the page and its words
- `src/drawings.tsx`: the あ, stroke by stroke
- `src/home`: how a home is made, from rectangles to a furnished 3D model
- `src/theme.ts`: light and dark, and the circle that opens between them
- `cloudflare.config.ts`: the Worker's name and domain

`npm run deploy` builds the site and puts it on Cloudflare. It needs `npx cf auth login` once.

## The home

The animation plays the real steps of the [rental search demo](https://tokyo-rental-search.loganstapleton.workers.dev/about), with one home from it. `plan`, `model` and the surfaces in `shaders.ts` are copied from there.

- `story.ts`: when each step starts, and its caption
- `flat.ts`: the plan, drawn as SVG
- `build.ts`, `scene.ts`: the 3D model and how it is drawn, both in a worker (`scene.worker.ts`)
- `play.ts`: the clock that runs both

Every frame depends only on the time. With `npm run dev`, `story(19)` in the browser's console shows that moment, and `story()` goes on from there.

`still.webp` is the scene at `story(28.5)`. It is for browsers without 3D and people who prefer less motion.

`public/og.png`, the picture shown when the site is shared, is a screenshot of `still.webp` and the あ side by side. Retake both if the drawings change.
