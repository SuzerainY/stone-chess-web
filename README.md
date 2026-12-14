# stone-chess-web

The public website for [Stone Chess](https://github.com/SuzerainY/stone-chess-go), a UCI chess engine written in Go.
It is a single-page [Next.js](https://nextjs.org) site (App Router, TypeScript, Tailwind CSS, shadcn/ui).

## Requirements

Node.js 20.9 or later and npm. Adding shadcn/ui components with the CLI needs Node.js 20.18.1 or later.

## Commands

| Task | Command |
|---|---|
| Install dependencies | `npm install` |
| Run the development server on http://localhost:3000 | `npm run dev` |
| Lint, failing on any warning | `npm run lint` |
| Type-check | `npm run typecheck` |
| Unit tests (Vitest; each `*.test.ts` sits beside its code) | `npm test` |
| Production build | `npm run build` |
| Serve the production build | `npm run start` |

## Editing the copy

All text and links on the page are in [src/content/site.ts](src/content/site.ts), except the Lichess stats and live game, which are in [src/content/lichess.ts](src/content/lichess.ts).
That copy is separate because client components import it, and only what they import is sent to the browser.
The `SiteContent` and `LichessContent` types check every edit at compile time.
A link's href type sets its behaviour: an `https://` link opens in a new tab, and a `#` link scrolls within the page.
Every link renders through `SiteLink` in [src/components/site-link.tsx](src/components/site-link.tsx), and lint rejects a bare `<a>`.

## Layout

| Path | Contents |
|---|---|
| `src/app/` | Layout, page, global styles and the favicon and app icons |
| `src/components/` | Page sections, the theme toggle and the brand marks |
| `src/components/ui/` | shadcn/ui components, added with `npx shadcn add` |
| `src/content/site.ts` | All copy and links, except the Lichess copy |
| `src/content/lichess.ts` | The copy of the Lichess card: ratings, the live or last game, and the challenge |
| `src/lichess/` | Lichess API URLs, the decoders that check every response at the boundary, and the live-game watcher; recorded responses in `testdata/` |
| `src/assets/` | The logo used in the header and hero |

## Licence

Copyright (C) 2026 Ryan White.

This site is free software: you can redistribute it and modify it under the terms of the GNU General Public License, version 3 or (at your option) any later version, as published by the Free Software Foundation. See [LICENSE](LICENSE).
The source of the deployed site is the `main` branch of this repository.
The Stone Chess engine itself is a separate project under the MIT License.
