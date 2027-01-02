# stone-chess-web

The public website for [Stone Chess](https://github.com/SuzerainY/stone-chess-go), a UCI chess engine written in Go.
It is a [Next.js](https://nextjs.org) site (App Router, TypeScript, Tailwind CSS, shadcn/ui): the home page, and `/play`, where visitors play Stone in the browser.

## Requirements

Node.js 20.9 or later and npm. Adding shadcn/ui components with the CLI needs Node.js 20.18.1 or later.
Building the engine for the browser needs git, Go and a POSIX shell; the script fetches the Go toolchain the pinned engine names. The release checks need the same.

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
| Build the pinned engine to WebAssembly and check its bench node count and the release's hashes | `sh scripts/build-engine.sh` |
| Run a release check (see [Updating Stone](#updating-stone)) | `npm run check:<name> -- <args>` |

## Editing the copy

All text and links on the home page are in [src/content/site.ts](src/content/site.ts), except the Lichess stats and live game, which are in [src/content/lichess.ts](src/content/lichess.ts). The copy of `/play` is in [src/content/play.ts](src/content/play.ts), and that of `/analyze`, which nothing links to yet, in [src/content/analyze.ts](src/content/analyze.ts).
That copy is separate because client components import it, and only what they import is sent to the browser.
The `SiteContent`, `LichessContent`, `PlayContent` and `AnalyzeContent` types check every edit at compile time.
A link's href type sets its behaviour: an `https://` link opens in a new tab, a `#` link scrolls within the page, and a route such as `/play` opens in the same tab.
Every link renders through `SiteLink` in [src/components/site-link.tsx](src/components/site-link.tsx), and lint rejects a bare `<a>`.

## Releasing the site

stonechess.com is deployed from the `production` branch: DigitalOcean rebuilds and redeploys the site on every change to it.
Pull requests merge into `main`, which deploys nothing, so several changes go live together.

1. Open a pull request from `main` into `production` that lists the changes going live.
2. Merge it with a merge commit, never a squash, so every commit on `main` stays in `production`'s history and the next release shows only new changes.

`production` changes only through these pull requests. To undo a change, revert it in a pull request into `main`, then release.

## Publishing work

Papers live at `/archive`. Each one is a typed TypeScript file, not markdown, so the tests can check its figures against the data behind them. How a paper is written, and what evidence it needs, is in [docs/white-papers.md](docs/white-papers.md).

| Part | Where |
|---|---|
| Text, tables, charts, references and revision history | `src/content/papers/<slug>.ts` |
| Results, the programs that made them and a `provenance.json` for each set | `public/archive/<slug>/evidence/` |
| Page, share image and PDF route | `src/app/archive/<slug>/` |
| PDF, and the manifest that ties it to the text | `archive-pdf/` |
| List of papers, which also feeds the archive page, feed and sitemap | `papers` in `src/content/archive.ts` |

A draft is public. It goes live with the next release, marked as a draft, and this repository shows it before that. Commit nothing that must stay private.

### Add a paper

1. Agree on the claims and the text. Whoever ran the experiments checks every claim against the data.
2. Add the evidence, with a `README.md` in its folder that carries the draft notice from `statusNotices` in `src/content/archive.ts`.
3. Add the paper file with `status: "draft"` and a first entry in `revisions`. That entry's date shows as "First drafted".
4. Copy the route folder of an existing paper, change its slug, and add the paper to `papers`.
5. Run `npm test`. It fails when, for example, a quoted figure is not in its evidence, a hash does not match, a reference is never cited, or the "Limits" or "What didn't work" section is missing.
6. Print the PDF, as below, so that readers can download it.
7. Get the project owner's approval, then open a pull request into `main`. The draft goes live with the next release.

To read it first, run `npm run dev` and open `http://localhost:3000/archive`.

### Turn a draft into a published paper

1. Get the project owner's approval of the final text.
2. In the paper file, set `status` to `in-progress` (more results to come) or `complete`, set `published` to the day of publication, and add a `revisions` entry with the same date.
3. Remove the draft notice from the evidence `README.md`.
4. Print the PDF, as below, after the last change to the text.
5. Open a pull request into `main` with all of it, then release. The page then shows "First published" with that date.

### Update a published paper

Edit the paper file, add a `revisions` entry that says what changed, and print the PDF again in the same pull request. The feed announces the new revision. `published` keeps its first date.

### Publish a new edition

A paper about a versioned list, such as the position types, gets one edition for each version of the list. The rules are under "Editions" in [docs/white-papers.md](docs/white-papers.md#editions).

1. Get the evidence from whoever released the list: boards, counts, limits and answers, all made with the new version. Old boards need their types worked out again, because a new type may apply to them.
2. Add the release to `scripts/archive/type-doc.ts` and run `npm run sync:position-types`, which writes `src/content/papers/position-types/list-<version>.json`.
3. Copy the last edition's content files and edit the copies. Never edit an older edition's files for a new one.
4. Follow "Add a paper" from step 2, with `edition` set and the slug `<list>-<version>`. While it is a draft, the card lists it under "Other editions", which starts closed, and `/archive/<list>` does not move.
5. Follow "Turn a draft into a published paper". The card, `/archive/<list>` and the notice on older editions then move to it by themselves. Older editions need no change and no new PDF.

The second edition of the position types also needs these, once:

- Rename the 2.0.0 files that have no version in their names: `position-types-counts.ts`, `-examples.ts`, `-layout.ts`, `-links.ts` and `-list.ts`, with their tests. Leave `position-types-2.0.0.ts` where it is, because its page and PDF link to that path. The label-depth paper must keep using the 2.0.0 boards.
- Make `sync:position-types` take the version. It is fixed to 2.0.0.
- Move `secondBoardTypes` and `nearMissTypes` out of `src/archive/type-entry.ts` into each edition, so that new boards can't fail an older edition's checks.
- Add `changes` to `Edition`: the version it follows, and the types added, changed in rule and retired. 2.0.0 leaves it out, which keeps its PDF current. Test that every edition but the oldest has it, that it follows the edition before it, and that the types added match the two lists. The card and the notice then say what changed.

### Keep the PDF up to date

Any change to a paper file makes its PDF out of date. The Share menu then stops offering the download, and for a published paper `npm test` fails until the PDF is printed again. Drafts are exempt from the test. A change to the page's design or shared wording is not detected, so print the PDFs again after one.

1. Build and start the site: `npm run build && npm run start`.
2. In another shell, run `npm run print:paper -- <slug> --browser <path to Chrome or Edge>`, or set `STONE_PDF_BROWSER` instead of `--browser`. `--base` gives another server address than `http://localhost:3000`. The script refuses a server built from other content than the checkout's.
3. Read through the PDF: page breaks, wide tables, charts and maths. `pdftotext` and `pdftoppm`, from poppler, help to compare it with the last one.
4. Commit `archive-pdf/<slug>.pdf` and `archive-pdf/manifest.json` with the change that made them.
5. Build again to see the download in the Share menu.

PDFs are US Letter with half-inch margins, set in `src/app/globals.css`. They are served from `/archive/<slug>/paper.pdf`. A running server looks for them only when it starts, so restart it after printing to see the download.

## Updating Stone

Each engine release gets one site PR that moves the pin:

1. Set `tag` and `benchNodes` in [src/engine/pin.json](src/engine/pin.json), with `wasmSha256` and `wasmExecSha256` from the release's `SHA256SUMS` for `stone-wasm-<tag>-js-wasm.wasm` and `stone-wasm-<tag>-wasm_exec.js`, `goToolchain`, the Go that built them: `grep -a -o -m1 'go1\.[0-9]*\.[0-9]*' stone-wasm-<tag>-js-wasm.wasm`, and `goExperiment`, the `GOEXPERIMENT` in the tag's `.github/workflows/release.yml`. Without it, the bench counts match but the bytes do not.
2. Run `sh scripts/build-engine.sh`, which writes `public/engine/<tag>/`.
3. Delete the previous `public/engine/<tag>/`.
4. Run lint, typecheck, the tests and the build.
5. Update the status box and the roadmap results in [src/content/site.ts](src/content/site.ts). Murphy words any estimate.
6. Run the checks below for every tier the release falls in, and give their results in the PR.

A check shown without a command is run by a script that a tooling PR adds before the next engine release. fastchess, the opening book and Stockfish are passed to those scripts as arguments.

**Every release**

- **Bench equality and the release's bytes.** `build-engine.sh` first downloads the release's `SHA256SUMS` and fails unless pin.json's two hashes are its `stone-wasm-<tag>-*` lines. It then builds the tag with `goToolchain` and fails unless the native and wasm bench node counts of `cmd/stone` both equal `benchNodes`, and unless its `cmd/stone-wasm` build and `wasm_exec.js` hash to the release's assets. Equal counts and bytes show that the browser runs the release itself, searching exactly as the native build does.
- **Depth at the node limits.** `npm run check:depth -- <work-dir>`. The median completed depth at 400 and 10,000 nodes, split into opening, middlegame and ending positions, against a v0.3.0 baseline measured once and committed as data.
  - The check builds v0.3.0 and the pinned tag natively into `<work-dir>`, a folder outside the repository that keeps the builds for the next run, and checks each build's bench node count and UCI name every time.
  - Both search each position in [scripts/release/data/positions.txt](scripts/release/data/positions.txt) from `ucinewgame` with the site's desktop options, also at Club's node limit in [src/play/levels.ts](src/play/levels.ts) when that is neither 400 nor 10,000. A position's depth is that of the last scored `info` line. A position where either build reports a mate at a limit is left out of both medians there.
  - v0.3.0 must reproduce [its baseline](scripts/release/data/depth-v0.3.0.tsv) exactly, or the run is invalid (exit code 2). The check fails (exit code 1) when the new build is below Club's floor.
  - **Club's floor.** At the node limit Club would ship with, at least 8 of the 30 middlegame positions complete depth 2 (v0.3.0: 13). Below that, fewer nodes cannot weaken Club further, since depth 1 always completes: stop and take it to Angela, because Club then needs the horizon picker.
  - On v2.0.0, 12 of the 30 middlegame positions complete depth 2 at 260 nodes. Club plays through the horizon picker from v2.0.0 and has no node limit, so this count is now information only.
  - `--write-baseline` rewrites the baseline, only when the position set changes.
  - `--club-nodes <N>` measures Club at N instead of its limit in levels.ts, for the points of a re-set bracket.
  - The set's notes say where its positions come from. The middlegame and ending positions were drawn from held-out self-play positions by `npm run sample:positions -- <held-out.txt> <stockfish> <work-dir> <seed> <out-file>`, banded by Stockfish's score so that neither build's score chooses them, and kept only within ±250 cp by v0.3.0, so that the score scale's ±300 filter drops a position only because of the new build.
- **Drift match.** `npm run check:drift -- <work-dir> <fastchess> <book> <out-dir>`. The new build at a level's current node limit against v0.3.0 at the level's original limit (400 or 10,000), for Strong club, and for Club while it has a node limit. The level plays through the level engine at its node limit (`--nodes`), so its games are the site's own, conversion included. Then the horizon levels, which search with the new build: Club against v0.3.0 at 400 nodes for a target of 0, Casual against v0.3.0 at 400 nodes and Beginner against Casual, each for a target of −250 (see Calibrating the horizon levels). v0.3.0 is built from its tag with its go.mod toolchain, never taken from a kept binary.
  - 400 games on our book, with `-repeat` and concurrency 1. v0.3.0 plays with `nodes=N`, Hash 16 and no clock, so fastchess sends `go nodes N`. The level engine ignores its 60+1 clock and Hash, and sends Stone `go movetime 3000 nodes N`, as the site does without a clock, or `go nodes 50000` in conversion.
  - The book is a `.pgn` or `.epd` file with at least 700 openings, played in order: for the clubs the first 400 games use openings 1 to 200 and the extension uses 201 to 600, so no opening repeats. `<out-dir>` must be new; each level's games, events and fastchess log go in a folder of their own.
  - Δ is the new build minus v0.3.0, computed from the game results as 400 × log10(s / (1 − s)) with s the new build's score, and printed with a 95% interval from the scores of the opening pairs.
  - |Δ| ≤ 30 Elo keeps the level, and |Δ| ≥ 70 re-sets it.
  - Between 30 and 70, play 800 more games and decide on all 1,200: below 50 keeps the level, 50 or more re-sets it.
  - An illegal move, a time forfeit, a disconnect, a crash or a missing game makes the run invalid (exit code 2). A level to re-set ends the check with exit code 1, after printing the first guess for N, which sets one end of the bracket in re-setting below.
  - Beginner and Casual follow the same rule, measured from the target: Δ − target within 30 keeps the level, 70 or more re-sets its shallow share, and between them 800 more games decide at 50. Their first 600 games use openings 1 to 300 and the extension 301 to 700, since a match near a 19% score is noisier in Elo.
  - `--smoke <pairs>` plays that many pairs a level to test the setup, and decides nothing.
- **Draw offers.** `npm run check:draws -- <work-dir>`. 20 fixed positions in [scripts/release/data/draw-offers.txt](scripts/release/data/draw-offers.txt), each with the visitor to move, run through the site's own rule in [src/play/draw-offer.ts](src/play/draw-offer.ts) after a `go nodes 50000` search from `ucinewgame`, against the golden file's accepts and declines. A search-only change can flip a verdict, so this runs for every release.
  - v0.3.0 must reproduce every golden score exactly, or the run is invalid (exit code 2). The check refuses a golden file whose scores do not give its verdicts, or that puts a score within 50 cp of the acceptance line, −30, outside the level endings, the sentinels and the opening.
  - The two sentinels at halfmove clock 80 flip only under the 50-move scaling, which no release ships yet. A sentinel that holds passes. A flip is reported and passes, and goes to Murphy: without the scaling it is a real change of verdict.
  - On v1.0.0, every verdict held, both sentinels included (S1 −40 → −80, S2 28 → 47 cp from Stone's side), and the pairs agree within 4 and 13 cp.
  - On v2.0.0, every verdict held, both sentinels included, and the pairs agree within 3 and 1 cp.
  - The colour-flipped pairs must score within 25 cp of each other from Stone's side; a sign error moves a score 350 cp or more.
  - Any other changed verdict fails the check (exit code 1) and goes to Angela.
- **Won endings.** `npm run check:endings -- <work-dir>`. Every level below Full strength plays out the 8 endings in [scripts/release/won-endings.ts](scripts/release/won-endings.ts), queen, rook, queen and bishop, and queen and rook against a bare king, each once for White and once for Black, through the site's own move choice, against the pinned build defending at `go nodes 10000`. A level that fails to mate in one of them fails the check (exit code 1).
  - The level and the defender each run in their own Stone process with the site's desktop options, both starting each ending from `ucinewgame`, and the level's random draws are seeded as in the level engine, so a run gives the same games each time.
  - On v2.0.0, every level wins all 8.
- **Browser games.** Real games at each level on a desktop. Then a Full strength 3+2 game and a Club game on a real phone, by hand, because CDP CPU throttling does not slow the engine's worker. A time loss, a frozen reply or an unanswered draw offer blocks the bump.

**When the evaluation changes (v0.4.0's Texel-tuned evaluation, v1.0.0, and every net).** The person moving the pin decides this and says so in the PR. It applies when the engine's release notes, or `git diff <pinned tag> <new tag> -- internal/eval`, show any change to the evaluation, including retuned weights and the 50-move scaling. When in doubt, run the tier.

- **Score scale.** `npm run check:scale -- <work-dir>`. Score the 90 positions in [scripts/release/data/positions.txt](scripts/release/data/positions.txt) with v0.3.0 and the new build at 50,000 nodes each, keep those where both scores are within ±300 cp, and give as `cpScale`, in the PR that moves the pin, the ratio of the spreads of the two builds' scores over the kept positions: sd(v0.3.0) / sd(new), each a population SD about that build's own mean (the reduced-major-axis slope).
  - The spread ratio treats both builds alike and ignores a constant offset, because the site compares moves within one position. A fit of one build's scores on the other's would shrink the slope wherever the builds disagree.
  - Both builds search each position from `ucinewgame` with the site's desktop options, sent as the FEN of its final position with halfmove clock 0, opening lines included. A score is the search's last exact one, read from White's view; a bound is a limit, not a value.
  - For each phase and for all kept positions, the check prints the drops, Pearson's r, the slope and its 95% interval, exp(ln(slope) ± 1.96·√((1 − r²)/n)), then `cpScale` from all kept positions. Every score goes to `<work-dir>/scale-<tag>.tsv`.
  - It also prints the mean offset, new build minus v0.3.0, over all kept positions and split by White and Black to move. This is information only and never fails the check.
  - On v1.0.0, `cpScale` is 1.064 (95%: 0.930 to 1.217) over 89 kept positions, with r 0.76. By phase, r is 0.38 in the opening, 0.71 in the middlegame and 0.87 in the ending; the opening's r is the case that made the check information only.
  - On v2.0.0, `cpScale` is 1.102 (95%: 0.968 to 1.255) over all 90 positions, every one kept. By phase, r is 0.79 in the opening, 0.68 in the middlegame and 0.83 in the ending. The opening's slope, 1.549, is more than 25% above the ending's, 1.090, so it goes to Angela and Murphy before any rule reads `cpScale`.
  - A position where either build's search gives no exact score is skipped, and counted per phase under "no exact score". The run stays valid, but the check warns when more than 1% of the 180 searches are skipped: look into why. A phase that keeps fewer than 20 of its 30 positions after every drop makes the run invalid (exit code 2).
  - **The check is information only while no play decision reads `cpScale`,** and exits 0 once the run is valid. It notes a phase with r below 0.5, where the builds rank its positions too differently for one scale, and one with r from 0.5 to below 0.7, where they agree loosely. At 30 positions a phase, r is too noisy to gate on: v1.0.0's opening r of 0.38 has a 95% interval of about 0.02 to 0.65, which holds v0.4.0's 0.62, and v0.3.0's opening scores, the reference, sit in a flat ±50 cp band. The PR that first wires `cpScale` into a rule restores the gate, with 90 or more positions a phase.
  - No play decision reads `cpScale` today: the levels choose moves by search alone, and the draw-offer rule compares Stone's raw score with fixed lines, −30 cp, and +20 cp in a level ending. It is recorded so that a rule comparing Stone's scores across releases has it; such a rule would multiply centipawn scores by it once, clamp them at ±1500, and never scale mate scores. Those fixed lines are in the current release's raw scores, so a release whose `cpScale` is far from 1, as a first net's may be, moves where they fall; `check:draws` shows whether any verdict flips.
  - The thinking trace, Analyze and the PGN show Stone's raw score.
  - The fit is always against v0.3.0, never from release to release. It also notes opening and ending slopes that differ by more than 25%, the larger above 1.25 times the smaller: take that to Angela and Murphy before any rule reads `cpScale`.
- **Re-set a drifted level.** Δ is the new build minus v0.3.0, so positive means stronger. The drift match's first guess, N = current N × 2^(−Δ/120), with 120 Elo per doubling an estimate, only sets one end of a bracket of node limits: 120 Elo per doubling is likely too small at these limits, so the guess overshoots, and the other points go between it and the current N; a fit through the bracket picks N, and a confirmation on unused openings accepts it.
  - **Club's floor first.** Run `npm run check:depth -- --club-nodes <N> <work-dir>` at each Club point, and drop a point below the floor. If the crossing lies below the lowest point that passes the floor, stop and take it to Angela: fewer nodes cannot weaken Club further, so it needs the horizon picker.
  - **Bracket.** `npm run check:drift -- --level <club|strongClub> --nodes <N,N,N> [--start <opening>] [--games <games>] <work-dir> <fastchess> <book> <out-dir>`. Three node limits around the expected N, each played for `--games` games (1,200 by default, and no fewer) from opening `--start` (1 by default). Every point plays the same openings, so that opening luck cancels between them.
  - The points play in parallel, one fastchess process and one core each, each at concurrency 1. Each point's level plays through the level engine at that point's node limit, as in the drift match. Both builds clear the transposition table and the history on `ucinewgame`, so a game's moves do not depend on which process plays it. Each point's games, events and fastchess log go in `<out-dir>/<level>/<N>/`, and every point in `<out-dir>/<level>/points.tsv`.
  - The check fits Δ against log2 N by least squares, weighting each point by the inverse square of its standard error, the width of its 95% interval over 3.92. It prints the slope and the N where the fit crosses 0, each with a 95% interval, and exits 0.
  - It prints no crossing, and exits 1, in two cases. When the slope's interval is not above 0, the points don't resolve the slope: widen the bracket. When the crossing falls outside the bracket, add a point beyond it. Shared openings correlate the points' errors, so the crossing's interval is approximate; the confirmation decides.
  - **Confirmation.** Play the crossing's N on openings no bracket point played, for 2,000 games: `--nodes <N> --start 601 --games 2000` for Club, and `--start 1601` for Strong club. Then `npm run fit:drift -- --confirm <confirmation points.tsv> <bracket points.tsv>...`.
  - It passes (exit code 0) when |Δ| ≤ 25 Elo and the confirmation's 95% interval holds the fit's prediction at that N. A miss (exit code 1) prints the refit with the confirmation's point added: confirm the refit's N on openings no run of that level has played (`--start 2601` for a first refit at either level), and pass every earlier points file to `fit:drift`, including the failed confirmation, so the check can refuse shared openings, rather than nudging N by hand or extending the run.
  - `npm run fit:drift -- <points.tsv>...` refits points from earlier runs without playing a game. It refuses points from different levels or reference limits, and a confirmation that shares openings with the bracket (exit code 2).
  - With `--level` and `--nodes`, `--smoke <pairs>` plays that many pairs a point, writes no points and decides nothing.
  - Club's new N must also pass Club's floor in the depth check.
  - On v0.4.0, Club is 260 nodes, at its floor: 8 of the 30 middlegame positions complete depth 2 there. Its bracket crosses 0 at about 213 nodes, below the floor, so Club takes the lowest N that passes it. The next evaluation change is expected to push Club below its floor, and then Club needs the horizon picker.
  - On v0.4.0, Strong club is 6,000 nodes, the fit's 5,978 rounded within the crossing's 95% interval, 5,755 to 6,210.
  - On v1.0.0, Club keeps 260 nodes: its drift match measured Δ +28.7 Elo (95%: −3.9 to +61.9). Its floor is still 260 nodes: 9 of the 30 middlegame positions complete depth 2 there, 6 at 240, 3 at 220 and 2 at 200, so the next drift match that finds Club too strong moves it to the horizon picker.
  - On v2.0.0, Club moves to the horizon picker: its drift match at 260 nodes measured Δ +293.0 Elo (95%: +256.7 to +335.3) over 400 games, and depth 1 always completes, so no node limit can weaken it enough. Its node limit is gone from [src/play/levels.ts](src/play/levels.ts), so `levelStrengths` takes Club's horizon strength; the drift check plays Club through the `club` pairing, and the depth check no longer applies the floor.
  - On v1.0.0, Strong club is 4,000 nodes, the fit's 4,019 rounded within the crossing's 95% interval, 3,860 to 4,184. Its drift match measured Δ +124.0 Elo at 6,000; the bracket at 2,900, 3,600 and 4,400 nodes fits +209 Elo a doubling, and the confirmation at 4,019 measured −1.9 Elo (95%: −16.1 to +12.3).
  - On v2.0.0, Strong club was first set to 860 nodes, before it converted won games: the fit's 857 rounded within the crossing's 95% interval, 819 to 897. Its drift match measured Δ +384.1 Elo (95%: +340.9 to +438.3) at 4,000; the bracket at 600, 1,000 and 1,700 nodes fits +169 Elo a doubling (95%: +152 to +187), and the confirmation at 860 on openings 1601 to 2600 measured −4.5 Elo (95%: −18.6 to +9.5). Converting won games made it stronger, so it was refitted: the bracket at 650, 820 and 1,000 nodes on openings 2601 to 3200 measured −59.0, +1.4 and +46.9, fits +171 Elo a doubling (95%: +129 to +212) and crosses 0 at 822 (788 to 858). Strong club is now 820 nodes, and the confirmation there on openings 3201 to 4200 measured +6.9 Elo (95%: −7.1 to +21.0).
  - On v0.4.0, the error profile passed: Murphy found that neither trigger fired. It ran `gamereview match` on the first 200 games of each confirmation, with Stockfish 19 at 250,000 nodes a move and rechecks at 2,500,000. Strong club's games were played at 5,978 nodes, which stand in for 6,000. Rates are per 40 moves within ±400 cp:

    | Level | Build | Blunders | Mistakes | Inaccuracies | Blunder share, phase 24–17 / 16–9 / 8–0 |
    |---|---|---|---|---|---|
    | Club | v0.4.0, 260 nodes | 6.86 | 4.18 | 5.37 | 60.5% / 25.1% / 14.4% |
    | Club | v0.3.0, 400 nodes | 6.92 | 4.26 | 5.20 | 67.2% / 21.9% / 10.9% |
    | Strong club | v0.4.0, 5,978 nodes | 2.71 | 2.68 | 3.66 | 51.8% / 22.6% / 25.6% |
    | Strong club | v0.3.0, 10,000 nodes | 2.85 | 2.52 | 3.34 | 48.0% / 27.2% / 24.8% |
  - On v1.0.0, the error profile passed: Murphy found that neither trigger fired. It ran `gamereview match` on the first 200 games of Strong club's confirmation, at the v0.4.0 settings. Its games were played at 4,019 nodes, which stand in for 4,000. Club kept its limit and was not profiled. Rates are per 40 moves within ±400 cp:

    | Level | Build | Blunders | Mistakes | Inaccuracies | Blunder share, phase 24–17 / 16–9 / 8–0 |
    |---|---|---|---|---|---|
    | Strong club | v1.0.0, 4,019 nodes | 3.02 | 2.69 | 3.70 | 57.0% / 24.5% / 18.5% |
    | Strong club | v0.3.0, 10,000 nodes | 2.87 | 2.57 | 3.83 | 52.5% / 30.2% / 17.3% |
- **The levels as UCI engines.** `npm run -s level:engine -- --level <beginner|casual|club|strongClub> [--shares <horizon>:<share>,...] [--nodes <N>] --stone <stone binary>` plays any level below Full strength over UCI on stdin and stdout with the site's own move choice, [src/play/stone-move.ts](src/play/stone-move.ts), so that fastchess can match it against other engines. Calibrating the levels is a check of its own.
  - It runs the native build of the pinned tag, checked by its UCI name, with the site's desktop options. Its scores are the browser's: the native and wasm builds' bench node counts are equal, and the picker sends only `go depth D` and, in conversion, `go nodes 50000`.
  - A horizon level searches every legal move from the opponent's side with the full game history, as on the site; a node-limited level searches once, at its limit. The level ignores the clocks and `go`'s limits, and plays an only move without a search. It does not use the opening table, since a match starts from a book's openings.
  - **Conversion.** Every level below Full strength, Beginner, Casual, Club and Strong club, plays a won game out with Stone's own move from one `go nodes 50000` search, in place of the picker or its node limit, and an only move without a search. The rule is `convertsWonGames` in [src/play/levels.ts](src/play/levels.ts), by kind of strength; Full strength searches as always. Leads are in material, pawn 100, knight and bishop 300, rook 500 and queen 900, counted for the side to move. A level enters conversion when its lead is at least 1,500; or at least 1,000 when the opponent has at most 500 in pieces other than pawns or the material phase is 8 or less; or at least 500 when the opponent has only king and pawns. It stays in conversion while its lead is at least 700. The material phase counts knights and bishops 1, rooks 2 and queens 4, so the start position is 24. Both rules read only the positions where the level was to move, from the game's own moves, so a game still replays from its PGN. In [src/play/conversion.ts](src/play/conversion.ts), and the move choice in [src/play/stone-move.ts](src/play/stone-move.ts).
  - **Pacing.** The level engine plays at once; on the site, Beginner, Casual, Club and Strong club wait before showing each move, counting their own search time towards the wait. Full strength's own time management sets its pace, but it never shows a move sooner than 1 s for a move from the opening table or 0.6 s for any other. The wait is drawn at random from a band, chosen in this order: a mating move 1 to 2 s; an only move or a recapture on the square the visitor just captured on 0.5 to 1 s; moves 1 to 6 of the game 1 to 2 s; material phase 8 or less 1 to 2.5 s; any other move 2 to 5 s. A move in conversion waits like any other: a faster reply would show that the level had switched. On a clock every wait, Full strength's included, is at most a fortieth of Stone's time left plus 0.8 of its increment. In [src/play/pacing.ts](src/play/pacing.ts), with the bands in [src/play/levels.ts](src/play/levels.ts).
  - `--shares` replaces the level's horizon shares for calibration, such as `1:0.25,3:0.75`, and keeps its K and T. The shares must be above 0, each for a different horizon, and sum to 1.
  - The random draws are seeded from the game's start position and moves (FNV-1a), so the level plays the same move whenever the game so far is the same, and any game replays from its PGN alone.
  - It ignores `setoption`, `stop` and any other command, so the Hash a match sets never reaches Stone, which keeps the site's 64 MB. A `position` the site would refuse, an illegal move or a finished game, ends the run with exit code 2.
  - fastchess starts it as `cmd=<node> dir=<this checkout> args="node_modules/vite-node/vite-node.mjs -c vitest.config.ts scripts/release/level-engine.ts -- --level <level> --stone <stone binary>"`, in about half a second: vite-node must start in the checkout, and no path may contain a space.
  - `--nodes` plays the level at a node limit of N in place of its own strength, for the drift match and the brackets; it takes no `--shares`.
  - The drift fit, Δ against log2 N, applies only to a level at a node limit.
- **Calibrating the horizon levels.** `npm run check:drift -- --pairing <club|casual|beginner|beginnerAnchor> --shallow <s,s,...> [--start <opening>] [--games <games>] [--smoke <pairs>] <work-dir> <fastchess> <book> <out-dir>` plays a horizon level through the level engine, one fastchess process and one core per share, at concurrency 1. Each share s sets the level's shares through one knob, with K and T kept:
  - Each level draws h0 with share s and h1 with 1 − s, so s runs from 0 to 1; they differ in s and in their own K and T. A share of 0 drops its horizon. A higher s plays weaker.
  - `club` plays Club's horizon strength (K 4, T 60) against the anchor, v0.3.0 at 400 nodes, Club's original limit, for a target of 0, and its confirmation must land within 30 Elo of it. Its screen is pure h1, `--shallow 0 --games 200`. It is calibrated from v2.0.0, when Club switched to the horizon picker.
  - `casual` plays Casual against the anchor, v0.3.0 at 400 nodes, for a target of −250. `beginner` plays Beginner against Casual at its committed shares, also for −250, so Casual is calibrated and committed first. `beginnerAnchor` plays Beginner against the anchor and only reports: a delta outside −600 to −400 goes to Angela and Murphy.
  - The level engines play on a 60+1 clock they ignore, and the anchor gets Hash 16. The node and checkout paths must have no space.
  - **Screen:** one share, the level's committed one, with `--games 200`. **Bracket:** three shares around the screen's estimate, 400 games each (the default) on the same openings. The check fits Δ against s by weighted least squares, prints the share where the fit crosses the target with a 95% interval, and the share to confirm, rounded to 0.01. It exits 1 when the slope's interval is not below 0 or the crossing lies outside the bracket. Each share's games go in `<out-dir>/<pairing>/<s>/`, and the points in `<out-dir>/<pairing>/points.tsv`.
  - **Confirmation:** the rounded share on openings the bracket did not play, `--start 601 --games 800`. Then `npm run fit:ladder -- --confirm <confirmation points.tsv> <bracket points.tsv>...` passes (exit code 0) when Δ is within 50 Elo of the target and the confirmation's 95% interval holds the fit's prediction. A miss prints the refit with the confirmation's point, to confirm on unused openings.
  - **Calibrated values** (v0.4.0, 2026-12-21): Casual s 0.09, with a slope of −1,641 Elo a unit of share; Beginner s 0.21, with a slope of −689 (95%: −1,193 to −184) that is poorly known, and the knob may flatten above about 0.2.
  - **Calibrated values** (v1.0.0, 2026-12-25): Casual s 0.12. Its drift match measured −195.8 Elo over 1,400 games at 0.09, 54 above the target; the bracket at 0.09, 0.12 and 0.15 fits −1,770 Elo a unit of share (95%: −2,778 to −763) and crosses −250 at 0.118 (0.104 to 0.132), and the confirmation at 0.12 on openings 601 to 1000 measured −254.7 Elo (95%: −284.6 to −227.8).
  - On v1.0.0, Beginner keeps s 0.21: against Casual at 0.12 it measured −227.6 Elo (95%: −260.1 to −198.2) over 600 games on openings 1 to 300, 22 from the target. Its drift match, against Casual at 0.09, had measured −260.5.
  - **Calibrated values** (v2.0.0, 2026-12-30): Club s 0.06 at T 60, Casual s 0.20 and Beginner s 0.41.
  - On v2.0.0, Club's first bracket, at 0, 0.1 and 0.2 on openings 1 to 200, was not linear: it measured +310.0, −49.8 and −243.6 Elo, a far steeper fall from 0 to 0.1 than from 0.1 to 0.2, so its crossing at 0.099 was not trusted. A narrower bracket placed it: 800 games each at 0.06, 0.08 and 0.10 on openings 201 to 600 measured +86.4, +11.3 and −42.3, fit −3,208 Elo a unit of share (95%: −4,089 to −2,328) and cross 0 at 0.086 (0.081 to 0.090). The confirmation at 0.09 on openings 601 to 1000 measured −12.6 Elo (95%: −36.8 to +11.4).
  - On v2.0.0, Murphy then found that Club at T 40 captured into recaptures too often, so its T moved to 60 and its share was refitted: 800 games each at 0.04, 0.06 and 0.08 on openings 1001 to 1400 measured +47.6, −1.7 and −50.7, fit −2,459 Elo a unit of share (95%: −3,282 to −1,637) and cross 0 at 0.059 (0.054 to 0.065). The confirmation at 0.06 on openings 1401 to 1800 measured +17.8 Elo (95%: −6.1 to +41.9).
  - On v2.0.0, Casual's drift match measured −94.9 Elo (95%: −124.5 to −66.7) over 600 games at 0.12, 155 above the target. The bracket at 0.17, 0.21 and 0.25 fits −2,384 Elo a unit of share (95%: −3,228 to −1,539) and crosses −250 at 0.201 (0.190 to 0.211), and the confirmation at 0.20 on openings 601 to 1000 measured −228.2 Elo (95%: −258.4 to −200.7).
  - On v2.0.0, Club at its final setting beat Casual by 200 Elo (95%: 161 to 240) over 400 games on openings 1801 to 2000, played directly between the two; Murphy's floor for that gap is 150.
  - On v2.0.0, Beginner was measured against Casual at 0.20. Five points of 400 games on openings 1 to 200, from 0.27 to 0.50, gave 0.43 as the crossing, but its confirmation on openings 601 to 1000 measured −309.1 Elo (95%: −346.1 to −277.0) and missed. With that point in the fit the crossing moved to 0.41, and the confirmation there on openings 1001 to 1400 measured −242.2 Elo (95%: −273.6 to −213.8).
  - **Re-setting a level:** the first guess is s − Δ/slope, where Δ is the level's measured offset from its target, then a bracket of ±0.03 around it for Casual and ±0.05 for Beginner. If Beginner must play weaker and a higher s stops moving the result, take it to Murphy: T is its next knob, never the family.
  - Then the error profile, `gamereview match` on the games of each confirmation or re-check at the v0.4.0 settings: Stockfish 19 at 250,000 nodes a move, rechecks at 2,500,000, material phases 24–17 / 16–9 / 8–0, and rates per 40 moves within ±400 cp. Each level must blunder more often than its opponent in the same games: Casual at least 1.2 times as often as Club, and Beginner more often than Casual. Murphy reads the blunders for style.
  - **Blunder rates compare only within the same games.** An opponent's rate falls in lopsided games, because it spends them ahead: v0.3.0 at 400 nodes blundered 6.92 times per 40 moves against v0.4.0's Club, but 5.38 against Casual. A rate from one profile is never set against a rate from another.
  - **Sample size:** Casual needs 100 games. Beginner needs 150 to 200, because only about 17% of its moves fall within ±400 cp.
  - On v0.4.0, the levels' error profile passed. It ran on the first 100 games of each re-check after the mate fix, played on 00dc86c with Beginner at h0 0.21 and Casual at h0 0.09. Rates are per 40 moves within ±400 cp:

    | Games | Player | Moves within ±400 | Blunders | Mistakes | Inaccuracies | Blunder ratio, 95% |
    |---|---|---|---|---|---|---|
    | Casual against v0.3.0 at 400 nodes | Casual | 1,652 | 7.85 | 4.09 | 5.08 | 1.46× (about 1.23–1.74) |
    | | v0.3.0, 400 nodes | 1,568 | 5.38 | 3.93 | 5.03 | |
    | Beginner against Casual | Beginner | 1,225 | 8.69 | 4.24 | 4.44 | 1.54× (about 1.26–1.88) |
    | | Casual | 1,159 | 5.63 | 4.21 | 4.52 | |

  - On v1.0.0, the levels' error profile passed. It ran on the first 100 games of Casual's confirmation at 0.12 and the first 200 of Beginner's re-check against it. Rates are per 40 moves within ±400 cp:

    | Games | Player | Moves within ±400 | Blunders | Mistakes | Inaccuracies | Blunder ratio, 95% |
    |---|---|---|---|---|---|---|
    | Casual against v0.3.0 at 400 nodes | Casual | 1,315 | 7.85 | 4.17 | 4.20 | 1.43× (about 1.18–1.74) |
    | | v0.3.0, 400 nodes | 1,256 | 5.48 | 4.04 | 4.62 | |
    | Beginner against Casual | Beginner | 2,546 | 8.64 | 4.63 | 4.85 | 1.29× (about 1.14–1.47) |
    | | Casual | 2,466 | 6.70 | 4.74 | 4.64 | |

  - On v1.0.0, a scan of every picker game found no missed mate in 1 and no walk into a mate in 1 that another move avoided:

    | Run | Games | Missed own mate in 1 | Walked into an avoidable mate in 1 |
    |---|---|---|---|
    | Casual's drift match, at 0.09 | 1,400 | 0 | 0 |
    | Beginner's drift match, against Casual at 0.09 | 600 | 0 | 0 |
    | Casual's bracket, at 0.09, 0.12 and 0.15 | 1,200 | 0 | 0 |
    | Casual's confirmation, at 0.12 | 800 | 0 | 0 |
    | Beginner's re-check, against Casual at 0.12 | 600 | 0 | 0 |

  - Murphy's style read on v1.0.0: the style matches the labels.
  - Murphy's style read: greed (taking defended material and losing the capturer) and attacked pieces left unsaved rise the most from Club to Casual to Beginner, and missed tactics remain the largest kind of blunder at every level.
  - **Tuning Beginner's style:** if Beginner proves too solid tactically, raise its h0 share and tighten T at equal Elo, and confirm the pair with one bracket. Never change the family.

**Run it whenever the opening table changes (a rebuild or any edit), the limits change, or Stockfish is upgraded.** A new Stone release does not require a rebuild; if it gets one, run this check on the new table.

- **Opening table.** Stone proposes and Stockfish vetoes the opening moves in [src/play/opening-table.json](src/play/opening-table.json): the start position and the position after each of White's 20 first moves, each keyed by its repetition key.
  - `npm run build:opening-table -- <work-dir> <stockfish>` builds the table's proposing release, set in [scripts/release/opening-table-builder.ts](scripts/release/opening-table-builder.ts), into `<work-dir>`. At each node it searches every root move with `go nodes 1000000` from `ucinewgame` with the site's desktop options, reads Stone's last exact score, and proposes Stone's top five.
  - Stockfish (Threads 1, Hash 16) gives each proposal its loss: Stockfish's best minus the move, from `go nodes 1000000` without and with `searchmoves <move>`, each from `ucinewgame`. A mate against the mover is over any limit. A loss within 10 cp of a table window is decided on a rescore of both at 4,000,000 nodes.
  - The table keeps every proposal with a loss of 40 cp or less, and stores the loss. Full strength picks from the moves within 15 cp, Club and Strong club from those within 40 cp. A node where every proposal is vetoed stays in the table with no moves. Every proposal, kept or not, with its first and final loss, goes to `scripts/release/data/opening-table-<tag>.tsv`, committed with the table as the build's audit record.
  - `npm run check:variety -- <stockfish>` validates the committed table with Stockfish alone. It rescores each move at each level that keeps it, at 1,000,000 nodes unless `--nodes` sets it higher, with a rescore at 4x when the loss is within 10 cp of the level's gate: 25 cp for Full strength, 60 cp for the clubs.
  - The check fails (exit code 1) when a move is over its level's gate; when Full strength keeps fewer than two moves at the start position or after 1.e4, 1.d4, 1.c4 or 1.Nf3; when Club or Strong club keeps two or more moves at no more than half of the table's nodes; or when the table lacks a node of its tree or holds one outside it. The builder runs the same breadth and tree checks. A table that does not parse makes the run invalid (exit code 2). `--smoke` runs Stockfish at 20,000 nodes to test the setup, and decides nothing.
  - Murphy's opening lines, each with its level group and his note, are in [scripts/release/data/variety.txt](scripts/release/data/variety.txt).

**First net, or a new net architecture**

- **Error profile.** The engine repo's game reviewer (`cmd/gamereview`) with the Stockfish oracle, on about 40 drift-match games per level: blunders of 200 cp or more per 40 moves, and the game phase they fall in, against the HCE reference. If the profile differs, calibrate the levels with people before the release.
- **Phone timing.** On a real phone, in a timed game, time five draw offers in different positions, at least two of them middlegames with queens on, from the offer to Stone's answer. The visitor's clock runs while Stone considers, so the slowest must be within 1.5 s. A check over the cap gets fewer nodes and a redone draw-offer golden file; the acceptance rule is not changed.

Bench equality across the native AVX2, wasm SIMD and wasm scalar builds is part of the engine's release checklist.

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
| `src/engine/` | Stone in a Web Worker: the pinned version, the host for stone-wasm's message contract, UCI parsing and engine options |
| `public/engine/` | The pinned engine's WebAssembly build, `wasm_exec.js`, licences and checksums, written by `scripts/build-engine.sh` |
| `scripts/` | Shell scripts: the engine build, and the native build of any tag for the release checks |
| `scripts/archive/` | The script that prints a paper's PDF with a headless Chrome or Edge |
| `archive-pdf/` | Each paper's printed PDF and the manifest that ties it to the paper's content |
| `scripts/release/` | The release checks, run by `vite-node` with the site's own code; their tests, and the position sets and baselines in `data/` |
| `docs/` | Design documents, such as the Play and Analyze spec, and the white paper conventions |
| `src/assets/` | The logo used in the header and hero |

## Licence

Copyright (C) 2026 Ryan White.

This site is free software: you can redistribute it and modify it under the terms of the GNU General Public License, version 3 or (at your option) any later version, as published by the Free Software Foundation. See [LICENSE](LICENSE).
The source of the deployed site is the `production` branch of this repository.
The Stone Chess engine itself is a separate project under the MIT License; its WebAssembly build in `public/engine/` keeps that licence, and Go's `wasm_exec.js` keeps its BSD licence.
Formulas use the STIX Two Math font, which is under the SIL Open Font License 1.1: [stix-two-math-OFL.txt](src/app/fonts/stix-two-math-OFL.txt).
