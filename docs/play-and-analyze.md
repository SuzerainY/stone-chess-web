# Play and Analyze with Stone

This page specifies how visitors play against Stone and analyse with it on stonechess.com. Stone runs in the visitor's browser, so neither page needs a server engine. Play ships first, on the engine as it is today. Analyze follows once the engine can be stopped mid-search in a browser.

## What makes it worth using

Lichess already offers free Stockfish analysis, and Stone does not try to beat it. The pages offer three things Stockfish on Lichess cannot:

- **A real opponent.** Visitors play Stone at five strengths.
- **Watching Stone think.** A live trace shows each depth's best move, score and node count, including where Stone changes its mind.
- **Stone's own view.** Scores are labelled "Stone's view", never "best move". Later releases can be compared with earlier ones.

## Pages

There are two routes, `/play` and `/analyze`. They share one board component, one move tree and one engine worker. Both load their code only when opened, so the home page stays as light as it is now.

```
/play                                         /analyze
┌──────────────────────┬───────────────┐      ┌──┬────────────────────┬────────────────────┐
│                      │ Stone · Club  │      │▓▓│                    │ +0.8  depth 18     │
│                      │      4:12     │      │▓▓│                    │ 2.1M nodes         │
│        board         │───────────────│      │▓▓│       board        │ 1. Nf3 d5 2. g3 …  │
│                      │ 1. e4  e5     │      │░░│                    │────────────────────│
│                      │ 2. Nf3 Nc6    │      │░░│                    │ 1. e4 e5 2. Nf3    │
│                      │───────────────│      │░░│                    │   (2. f4 exf4 …)   │
│                      │ You    4:47   │      │  │                    │ 2… Nc6 3. Bb5      │
├──────────────────────┴───────────────┤      ├──┴────────────────────┴────────────────────┤
│ Takeback · Offer draw · Resign       │      │ Stone thinking: d16 Nf3 +0.6 → d18 Bb5 +0.8 │
└──────────────────────────────────────┘      │ Paste PGN/FEN · Lichess URL · Share · Export│
                                              └─────────────────────────────────────────────┘
```

On a phone, the board is full width. Below it sit the clocks or a thin eval bar, then one collapsed engine line and a move list that scrolls sideways. Moves are made by tap-tap or drag. No feature depends on hover.

## Play

- **Strengths: three levels in v1, five from v1.1.**
  - v1 ships Club, starting at 400 nodes, Strong club, starting at 10,000 (30,000 reached depth 7–8, too sharp tactically), and Full strength in your browser.
  - A node limit plays at the same strength on every device, where a time limit would make Stone weaker on a phone.
  - A shallow search errs more like a human than random blunders do: it misses tactics beyond its horizon, but its moves still make sense.
  - The labels describe how Stone plays and never give an Elo. A level's note never describes Stone's errors. A short gauntlet between neighbouring levels spaces the limits evenly. It is rerun for each release and publishes no rating.
- **v1.1 adds Beginner and Casual through a sampled perception horizon,** chosen in the site, not the engine.
  - The list shows them as Beginner and Casual, with no note, below Club. Both joined it in one change once calibration set their values. Their opening-table window is 40 cp, as for the clubs.
  - From v2.0.0, Club plays through the horizon too, since no node limit could weaken it enough: depth 1 always completes. Strong club keeps a node limit, 820 nodes on v2.0.0.
  - Each move, the level draws a horizon: h0 counts material, h1 is `go depth 1` from the opponent's side, negated, and hD is `go depth D`. On v2.0.0, Beginner draws h0 41%, h1 59%; Casual draws h0 20%, h1 80%; Club draws h0 6%, h1 94%.
  - Every legal move is scored at that horizon: after the move, Stone searches `go depth D` from the opponent's side, depth 1 for h0, and the score is negated. One move is picked among the top K with weight exp((score − best) / T): Beginner K 6, T 80; Casual K 4, T 40; Club K 4, T 60.
  - A mate in N scores 2000 − N from the mover's side, and centipawn scores are clamped to ±1500, so a sooner mate always outranks a later one. At h0 a move scores its material plus a tenth of its h1 score, clamped the same way, so quiet moves are not tied. A mate in its h1 score counts in full, either way, so a mate outranks any material.
  - Errors come only from the horizon, never from playing a move the level can see is bad: a move scored 200 or more below the best at its horizon, a blunder, is never picked. When the best score is a mate, for or against, only moves scoring the best are played: the shortest mate the level sees, and the longest defence. So a level always plays its own mate in 1, and from h0 up no level walks into one when another move avoids it. An only move is played without a search.
  - Scores come only from completed depths, and each search is sent the full game history. Positions that end the game are scored in the site.
  - Calibration set these values on v0.4.0 (2026-12-21), each confirmed over 800 games: Casual scored −252 Elo against v0.3.0 at 400 nodes, Club's original limit, and Beginner −268 against Casual. Beginner scored −536 against v0.3.0 directly. The calibration wrapper runs the site's own picker, seeded from the game so far, so any game replays from its PGN alone.
  - On v2.0.0, calibration set Club s 0.06, Casual s 0.20 and Beginner s 0.41. Club's target is to match v0.3.0 at 400 nodes, its original limit, within 30 Elo; the README records each match.
  - **Calibration targets.** The Elo ladder decides: each step, Beginner to Casual and Casual to Club, is 250 ± 50 Elo.
  - Blunder rates only check the direction. Per 40 moves they rise from Club to Casual to Beginner, and Casual's is at least 1.2 times that of its Club-strength opponent, v0.3.0 at 400 nodes, in the same games. Levels are compared by their rates per 40 moves, never by phase shares, and only within the same games, because an opponent's rate falls in lopsided games.
  - Style is checked in the games themselves. Both levels err through greed, taking defended material and losing the capturer, and by leaving attacked pieces unsaved, Beginner more often; Casual also misses forks and pins. No level walks into a mate in 1 or misses a free piece.
- **Won games are played out at every level except Full strength.** In a won game, Beginner, Casual, Club and Strong club play Stone's own move from one `go nodes 50000` search, in place of the horizon or the node limit, and an only move without a search.
  - The rule reads material only: pawn 100, knight and bishop 300, rook 500 and queen 900. A level enters conversion with a lead of at least 1,500; of at least 1,000 when the opponent has at most 500 in pieces other than pawns or the material phase is 8 or less; or of at least 500 when the opponent has only king and pawns. It stays in conversion while its lead is at least 700.
  - Only the positions where the level was to move count, from the game's own moves, so a game still replays from its PGN. The rule is in [conversion.ts](../src/play/conversion.ts).
- **Opening variety at every level.** Stone's first move, as White or as Black, comes from [an opening table](../src/play/opening-table.json) that Stone proposes and Stockfish vets. The level picks uniformly at random among the table's moves within its window: 15 centipawns of Stockfish's best for Full strength, 40 for every other level.
  - A position is looked up by its repetition key, and only at plies 0 and 1, counted from the FEN's move number. A game set up past move 1, or the start position reached again later (1.Nf3 Nf6 2.Ng1 Ng8), never uses the table.
  - Off the table, at a node that keeps no move for the level, and from Stone's second move on, every level plays its own search move.
  - Stone's own scores no longer choose: at the site's limits, v0.3.0's scores let through moves Stockfish scores more than 60 centipawns worse for the clubs, and more than 25 worse for Full strength.
  - A table move needs no search, so it shows after Stone's usual pacing.
- **Full strength is labelled "depends on your device".** Stone in a browser runs at about a third of its native speed, so the estimated CCRL Blitz figure for the native engine is never quoted for browser play.
- **Clocks:** 3+2, 5+3, 10+5 and 15+10, plus Unlimited. Every clock has an increment, so a stalled browser rarely costs a game on time. Clocks pause while the tab is hidden.
  - Each side's first move is free, as on Lichess: both clocks start after the second ply of the game, and a free move earns no increment. There is no abort.
  - Timed games send Stone both clocks and increments. Full strength then plays on the clock, with a Move Overhead of 250 ms for the worker's round trips.
  - In Unlimited, Full strength thinks for up to 3 seconds a move (`go movetime 3000`; it may stop sooner), with no choice offered. Unlimited shows no clock, only whose move it is and a quiet "Stone is thinking".
- **Stone's replies are paced like a person's,** the same at every level. Pacing never changes the move.
  - Before each reply shows, a level below Full strength waits for a time drawn at random from a band, chosen in this order: a mating move 1 to 2 s; an only move, or a recapture on the square the visitor just captured on, 0.5 to 1 s; moves 1 to 6 of the game 1 to 2 s; material phase 8 or less 1 to 2.5 s; any other move 2 to 5 s.
  - A move in conversion waits like any other move in its phase, so a level's replies do not suddenly speed up when it starts playing a won game out.
  - Search time counts towards the wait. In timed games every wait is capped at a fortieth of Stone's time left plus 0.8 of its increment.
  - Full strength's own time management sets its pace, but it never shows a move sooner than 1 s for a move from the opening table or 0.6 s for any other.
- **Colour:** White, Black or Random. Random is the default.
- **Takebacks are always allowed,** and the saved PGN records them.
- **There are no hints.** Analysis is one click away once the game ends.
- **Resign and draw offers.**
  - Resigning asks for confirmation.
  - Stone scores the offered position with a fresh 50,000-node search and accepts when it is being mated, or, from move 20 or once at least half the piece material is off (queen 4, rook 2, bishop or knight 1), when its own score, from its side of the board, is −0.3 or worse. In a level ending it also accepts at +0.2 or less. A level ending has no queens, and each side has the same pieces: one rook, or one or two bishops and knights, which count alike, with at most four pawns each. In a timed game this second rule applies only while you have at least half as much time left as Stone. It never offers a draw.
  - Threefold repetition, the 50-move rule and insufficient material are claimed automatically.
- **Promotion always shows a picker.** It never queens automatically.
  - As on Lichess, the board dims and the choices stand on the promotion file, from the promotion square back: queen, knight, rook, bishop.
  - A tap anywhere else, Escape or moving focus out of the picker cancels the move. A typed move such as `e8=N` needs no picker.
- **Premoves,** as on Lichess: one at a time, at every level and clock. A premove plays the moment Stone's move shows, if it is still legal; otherwise it is dropped. It costs the time it takes, about none, and earns the increment. A premove to the last rank opens the picker when it is made. The end of the game, a takeback, a new game, a right-click, Escape, or a click on an empty square or one of Stone's pieces clears it, unless the click sets a new premove, which replaces it. While the resign confirmation is open, Escape closes the confirmation first.
- **Play from a position:** set one up by FEN, or press "Play from here" in Analyze.
- **No visitor rating.** A local win, draw and loss record is kept for each level. A link sends anyone who wants rated games to StoneChessGo on Lichess.
- **The result screen** offers "Analyze this game" once Analyze exists, plus Copy PGN and "Open in Lichess analysis".

## Analyze

- **Eval bar and score:**
  - Scores are always shown from White's point of view, as `+1.3`, `#5` or `#-3`. They are converted from the engine's side-to-move score once, where the worker's output is read.
  - Rule draws show as "Draw".
  - Once the halfmove clock passes 60, it is shown, because a winning score means nothing if the 50-move rule comes first. Without tablebases, a large score in an ending can still be a draw.
- **Depth and nodes** are shown in small type, and only from completed depths. Scores are never smoothed. Seldepth isn't shown, because Stone doesn't report it, and adding it would touch the search's hot path.
- **Lines:** one line until the engine has MultiPV. After that, 3 by default, at most 5. Each line is in clickable SAN that plays it into the move tree.
- **Arrows:** the best move is drawn as an arrow. Once MultiPV exists, the second line is drawn fainter.
- **Analysis time:**
  - On desktop it runs until stopped.
  - On a phone it stops after about 20 seconds, with a "Go deeper" button.
  - It always stops when the tab is hidden.
- **The move tree:** playing a move on the board adds a variation. Variations can be promoted or deleted, and the arrow keys step through them.
- **What Stone is sent:** the game's starting position, the standard start or the imported FEN, plus every move since, never the current FEN alone, so repetition history and the halfmove clock survive.
- **Win percentage and WDL wait for a net trained on game results.** Lichess's formula is fitted to Stockfish's scores and would be invented on ours.
- **Full-game review waits for the first net.**
  - It will show marks (?!, ?, ??) and an eval graph, labelled "Stone's view, N nodes", and no accuracy percentage.
  - Accuracy scores swing with the engine and the depth, and visitors would set them beside Chess.com's.
  - Before it ships, it is checked on the bot's games against our Stockfish review.

## Bringing games in and out

These are the imports in order of value. The first five come with the first version of Analyze.

1. **Paste PGN or FEN.**
   - Variations, NAGs and `[%clk]` comments are accepted, as are `0-0` and the SetUp/FEN tags.
   - An illegal move stops the import there, and the message says where it is.
   - Illegal FENs are rejected with a plain message.
   - An en passant square is kept only where an en passant capture is legal.
   - Chess960 games are flagged as unsupported.
2. **A share link.**
   - The main line goes in the query string, as `fen` and `moves`.
   - The full tree goes in the fragment, compressed, so it never reaches server logs. It needs no server.
3. **A finished game against Stone,** in one click.
4. **A Lichess game URL or ID,** through Lichess's public export API. That request joins the same one-at-a-time queue as the live card.
5. **StoneChessGo's last game,** from the Lichess card.
6. Later: uploading a .pgn file, with a game picker.
7. Later: a Chess.com picker of the visitor's recent games. Chess.com's public API lists games by username and month, not by game ID, so a single game can't be imported from its URL.

**Export** gives:
- PGN with Lichess-style `[%eval]` comments, and a header naming "Stone vX.Y.Z (browser)" and the depth or nodes used;
- copy FEN;
- copy link.

Saved games are kept in the browser's own storage.

## How Stone runs in the browser

Stone is compiled from Go to WebAssembly (`GOOS=js GOARCH=wasm`) and runs in a Web Worker. Chad measured it on 17 December 2026, at commit 97069f0 with Go 1.27.4. An SPRT was running on the same machine, so the absolute speeds are under load. The speed ratios come from interleaved runs.

| What | Result |
|---|---|
| Bench node count | identical to native (3182378) |
| Speed | 1.07M nodes/s in an Edge Web Worker, 1.24M in Node, against 3.88M native: about 0.3× |
| Download | 3.16 MB raw, 905 KB gzip, 688 KB brotli |
| Start-up | 87–110 ms from a new worker to `uciok` (desktop, warm cache) |
| Memory | about 41 MiB with a 16 MB hash, about 90 MiB with 64 MB |
| `stop` during a search | never arrives without a yield; arrives in 23–28 ms with a yield every 32k nodes, at −1.2% speed |
| SIMD for a future net | Go 1.27's archsimd (GOEXPERIMENT=simd) reaches WebAssembly SIMD: about 11× faster than scalar Go on a 1024-lane int16 add-and-subtract, the accumulator's core operation (144 ns against 1570 ns) |

The approaches considered:
- **Server-side engine: rejected.** It costs one server core per visitor, and it opens a door to abuse.
- **WASI build: rejected.** It needs a shim and blocking input in the browser.
- **TinyGo: deferred.** It adds a second, unpinned toolchain and has no archsimd. It is worth one measurement later.

**The hash** is 64 MB on desktop and 16 MB on phones, fixed when the worker starts. Go's WebAssembly memory never shrinks, so changing the size restarts the worker.

**Play needs no engine change.**
- The unmodified build should work when the worker supplies its own `fs` read and write in place of `wasm_exec.js`'s stub.
- Each info line then lets the browser run, so the thinking trace streams live.
- Node-limited and timed searches end by themselves.
- A takeback or resign during Stone's turn ends the worker and starts a new one, from a module compiled once.
- `scripts/build-engine.sh` builds the tag pinned in `src/engine/pin.json`, copies the same toolchain's `wasm_exec.js`, and checks that the wasm and native bench node counts both match the pin. Its output in `public/engine/<tag>/` is committed.
- The mechanism was measured in Node, which uses its own asynchronous fs. The shim itself has not yet been built or run in a browser.

**Analyze needs one engine change.** Without it, a stop reaches the engine only at the end of a depth, and stepping through moves would restart the worker with an empty hash.
- The search calls a `pause` hook every 32k nodes. It is a no-op natively. In the browser it yields through a MessageChannel.
- A new entry point, `cmd/stone-wasm`, passes UCI lines in order through postMessage.
- Both land after a rules PR that adds the entry point to the engine's AGENTS.md and layer table.
- The evidence asked for:
  - a neutral native `NPS:` result;
  - a check that scripted-clock decisions are unchanged;
  - a `go infinite` and `stop` test;
  - a CI check that the wasm bench count equals native.
- Releases then publish the `.wasm` and its matching `wasm_exec.js` in SHA256SUMS. The site pins a version and its hash.

**Timing.** The engine change is two to three developer days. It is done while Phase 5 waits on test machines, such as during continuation-history or Texel runs. It never blocks the next Phase 5 item. It lands before the first net's data run freezes the labelling binary; otherwise it waits until that run ends.

**Licences.**
- The MIT engine ships inside the GPL site.
- `wasm_exec.js` keeps its BSD notice.
- chessops (GPL-3.0, from Lichess) parses PGN and FEN and generates legal moves for the board.

**Accessibility.** Chessground has no ARIA support, so the SAN move list is the accessible record. Moves can be entered from the keyboard, and engine output is announced through a live region.

## Build order

1. **`/play`, on today's engine.** It builds the board, move tree and worker that Analyze reuses. It includes calibrating the three v1 levels; Beginner and Casual follow in v1.1.
2. **The engine's browser stop,** alongside step 1: the rules PR, then the yield and `cmd/stone-wasm`, then publishing the wasm with releases.
3. **`/analyze`:** infinite analysis with stop, paste and share, Lichess and StoneChessGo import, export, and "Analyze this game" from Play.
4. **Later:**
   - MultiPV where the engine roadmap has it (after the first net's data run); `searchmoves` only if Analyze shows a need;
   - the net in the browser, with a SIMD build and a scalar fallback;
   - full-game review;
   - WDL after a results-trained net;
   - .pgn upload;
   - Chess.com;
   - Chess960, once the engine supports it;
   - comparing releases from the first wasm release on, starting with "Play an older Stone";
   - a measurement of TinyGo;
   - openings sampled from our CC0 book.

Never:
- pondering in the browser, which burns the visitor's CPU;
- threads in the browser, which Go's WebAssembly does not have;
- a visitor rating;
- a server-side engine.
