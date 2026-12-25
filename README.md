# loganstapleton.dev

My portfolio: one page, built with [TanStack Start](https://tanstack.com/start) and served by Cloudflare Workers.

**[See it live](https://loganstapleton.dev)**

[![Logan Stapleton, software engineer, beside a furnished 3D home and the hiragana あ](public/og.png)](https://loganstapleton.dev)

It shows two projects of mine: [Tokyo Rental Search](https://github.com/stapletl/tokyo-rental-search) and [Nihongo Cards](https://github.com/stapletl/nihongo-cards).

## Run it

With Node 22.18 or later:

```
npm install
npm run dev
```

- `src/routes/index.tsx`: the page and its words
- `src/drawings.tsx`: あ い う え お, stroke by stroke, over and over
- `src/home`: how a home is found and made, from a request in plain words to a furnished 3D model
- `src/theme.ts`: light and dark, and the circle that opens between them
- `cloudflare.config.ts`: the Worker's name and domain

## Deploy

Cloudflare builds and deploys `main` whenever it changes, and makes a preview of every other branch. To deploy by hand, sign in once with `npx cf auth login`, then run `npm run deploy`.

## The home

The animation plays the real steps of the [rental search demo](https://tokyo-rental-search.loganstapleton.dev/about), with one home from it. The request, its filters and the number of homes that each one leaves are what the demo itself finds. `plan`, `model` and the surfaces in `shaders.ts` are copied from there.

- `story.ts`: when each step starts, and its caption
- `search.ts`: the request, and the filters that its words turn into
- `map.ts`: Tokyo with its homes, and the way down to one of them. Both are drawn on a canvas (`pen.ts`)
- `flat.ts`: the plan, drawn as SVG
- `build.ts`, `scene.ts`: the 3D model and how it is drawn, both in a worker (`scene.worker.ts`)
- `play.ts`: the clock that runs them all

Every frame depends only on the time. With `npm run dev`, `story(36)` in the browser's console shows that moment, and `story()` goes on from there.

`still.webp` is the scene at `story(37.7)`. It is for browsers without 3D and people who prefer less motion.

`public/og.png`, the picture shown when the site is shared, is a screenshot of `scripts/og.html` at 1200 × 630. Take it again if `still.webp`, the あ or the words change.

### The map

`src/home/ground.json` is taken from the demo. Make it again if the demo's homes change, and put the numbers that the script prints in `FILTERS` in `story.ts`:

```
git clone https://github.com/stapletl/tokyo-rental-search ../tokyo-rental-search
node scripts/ground.mts ../tokyo-rental-search
```

The homes on it are made up. The rail lines, roads, rivers and sea are real, and simplified.

## The icon

Two rooms, one L-shaped and one with the light on: a floor plan, and an L for Logan. If it changes, make all of these again:

- `public/favicon.svg`: for browser tabs, in light and dark
- `public/favicon.ico`: the same at 16, 32 and 48 pixels, for browsers that can't show an SVG there
- `public/apple-touch-icon.png`: for home screens, `scripts/app-icon.svg` at 180 × 180

## License

The code is under the [MIT License](LICENSE). The map data is not: rail lines, roads, rivers and the sea come from others and [keep their own terms](docs/data-license.md).
