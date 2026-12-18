# stone-chess-web

The public website for [Stone Chess](https://github.com/SuzerainY/stone-chess-go), a UCI chess engine written in Go.
It is a [Next.js](https://nextjs.org) site (App Router, TypeScript, Tailwind CSS, shadcn/ui): the home page, and `/play`, where visitors play Stone in the browser.

## Requirements

Node.js 20.9 or later and npm. Adding shadcn/ui components with the CLI needs Node.js 20.18.1 or later.
Building the engine for the browser needs git, Go and a POSIX shell; the script fetches the Go toolchain the pinned engine names.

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
| Build the pinned engine to WebAssembly and check its bench node count | `sh scripts/build-engine.sh` |

## Editing the copy

All text and links on the home page are in [src/content/site.ts](src/content/site.ts), except the Lichess stats and live game, which are in [src/content/lichess.ts](src/content/lichess.ts). The copy of `/play` is in [src/content/play.ts](src/content/play.ts).
That copy is separate because client components import it, and only what they import is sent to the browser.
The `SiteContent`, `LichessContent` and `PlayContent` types check every edit at compile time.
A link's href type sets its behaviour: an `https://` link opens in a new tab, a `#` link scrolls within the page, and a route such as `/play` opens in the same tab.
Every link renders through `SiteLink` in [src/components/site-link.tsx](src/components/site-link.tsx), and lint rejects a bare `<a>`.

## Layout

| Path | Contents |
|---|---|
| `src/app/` | Layout, home page, global styles and the favicon and app icons |
| `src/app/play/` | The `/play` page: a static shell that loads the board and engine only on that page |
| `src/components/` | Page sections, the theme toggle and the brand marks |
| `src/components/ui/` | shadcn/ui components, added with `npx shadcn add` |
| `src/content/site.ts` | All copy and links, except the Lichess copy |
| `src/content/lichess.ts` | The copy of the Lichess card: ratings, the live or last game, and the challenge |
| `src/content/play.ts` | All copy of `/play` |
| `src/lichess/` | Lichess API URLs, the decoders that check every response at the boundary, and the live-game watcher; recorded responses in `testdata/` |
| `src/game/` | The move tree, legal moves, game-ending rules, start positions and PGN, shared by Play and Analyze |
| `src/play/` | The Play game model: levels, clocks, search requests, pacing, draw offers, the local record and the controller |
| `src/engine/` | Stone in a Web Worker: the pinned version, the `fs` shim, UCI parsing and engine options |
| `public/engine/` | The pinned engine's WebAssembly build, `wasm_exec.js`, licences and checksums, written by `scripts/build-engine.sh` |
| `scripts/` | Shell scripts, such as the engine build |
| `docs/` | Design documents, such as the Play and Analyze spec |
| `src/assets/` | The logo used in the header and hero |

## Licence

Copyright (C) 2026 Ryan White.

This site is free software: you can redistribute it and modify it under the terms of the GNU General Public License, version 3 or (at your option) any later version, as published by the Free Software Foundation. See [LICENSE](LICENSE).
The source of the deployed site is the `main` branch of this repository.
The Stone Chess engine itself is a separate project under the MIT License; its WebAssembly build in `public/engine/` keeps that licence, and Go's `wasm_exec.js` keeps its BSD licence.
