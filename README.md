# Bopzi

Free browser games. A static Next.js site: every page is pre-rendered, every game runs on the visitor's device, and nothing is stored on a server.

## Run it

```bash
npm install
npm run dev
```

`npm run build` writes the finished site to `out/`, which Cloudflare serves (see `wrangler.jsonc`).

## Settings

Set these as build-time environment variables. All are optional.

| Name | What it does |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | The site's real address, used in share links and the sitemap |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Shown on the contact page |
| `NEXT_PUBLIC_ADSENSE_PUB_ID` | `ca-pub-…`. Turns on the cookie question, ads between runs and "watch to continue". Without it no ad code loads |

## Where things are

- `src/data/games.ts`: the catalogue. Titles, text, controls, categories and looks. Home page order is the order here. The mosaic is one big tile plus groups of three, so keep the number of games at one more than a multiple of three. On wide screens the last corner is filled by categories when that number is 100, 109, 118 and so on.
- `src/games/play/`: one file per game.
- `src/games/kit/`: what the games share. Frame loop, input, synthesised sound, 2D and 3D helpers.
- `src/games/registry.ts`: maps a slug to its file, so each game downloads only when opened.
- `src/components/GameFrame.tsx`: start screen, levels, looks, pause and results around every game.
- `public/_redirects`: sends the previous site's game addresses to the closest new game.

## Add a game

1. Write `src/games/play/<slug>.ts` exporting `create(host)` and `music`. `wave-dash.ts` is a short 2D example and `slope-rush.ts` a 3D one. While `host.auto` is true the game should play itself, which drives the live start screen and the previews.
2. Add it to `registry.ts` and `games.ts`.
3. With the dev server running, make its cover and hover clip: `node scripts/capture.mjs http://localhost:3000 <slug>`.

`node scripts/solve-oops.ts` proves every Oops Level can be finished and must be rerun after changing one.
