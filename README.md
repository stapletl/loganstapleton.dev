# loganstapleton.dev

My portfolio: one page, built with [TanStack Start](https://tanstack.com/start) and served by Cloudflare Workers.

```
npm install
npm run dev
```

- `src/routes/index.tsx`: the page and its words
- `src/drawings.tsx`: the あ, stroke by stroke
- `src/home`: how a home is found and made, from a request in plain words to a furnished 3D model
- `src/theme.ts`: light and dark, and the circle that opens between them
- `cloudflare.config.ts`: the Worker's name and domain

`npm run deploy` builds the site and puts it on Cloudflare. It needs `npx cf auth login` once.

## The home

The animation plays the real steps of the [rental search demo](https://tokyo-rental-search.loganstapleton.workers.dev/about), with one home from it. The request, its filters and the number of homes that each one leaves are what the demo itself finds. `plan`, `model` and the surfaces in `shaders.ts` are copied from there.

- `story.ts`: when each step starts, and its caption
- `search.ts`: the request, and the filters that the AI makes of it
- `map.ts`: Tokyo with its homes, and the way down to one of them. Both are drawn on a canvas (`pen.ts`)
- `flat.ts`: the plan, drawn as SVG
- `build.ts`, `scene.ts`: the 3D model and how it is drawn, both in a worker (`scene.worker.ts`)
- `play.ts`: the clock that runs them all

Every frame depends only on the time. With `npm run dev`, `story(36)` in the browser's console shows that moment, and `story()` goes on from there.

`still.webp` is the scene at `story(45.3)`. It is for browsers without 3D and people who prefer less motion.

`public/og.png`, the picture shown when the site is shared, is a screenshot of `still.webp` and the あ side by side. Retake both if the drawings change.

### The map

`node scripts/ground.mts ../e-housing-example` takes the map out of a copy of the demo and writes `src/home/ground.json`. Run it again if the demo's homes change, and set the numbers it prints in `FILTERS` in `story.ts`.

The homes are made up. The rest is real, simplified, and credited as in the demo: roads and rivers from the [Geospatial Information Authority of Japan](https://github.com/gsi-cyberjapan/experimental_rdcl) by way of [hfu](https://github.com/hfu/rdcl-vt), boundaries from MLIT National Land Numerical Information, and stations and rail lines from [station_database](https://github.com/Seo-4d696b75/station_database) by Seo-4d696b75, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
