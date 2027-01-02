# Play and Analyze with Stone

This page specifies how visitors play against Stone and analyse with it on stonechess.com. Stone runs in the visitor's browser, so neither page needs a server engine. Play is live. Analyze is next, on the same pinned engine, v2.0.0.

## What makes it worth using

Lichess already offers free Stockfish analysis, and Stone does not try to beat it. The pages offer three things Stockfish on Lichess cannot:

- **A real opponent.** Visitors play Stone at five strengths.
- **Watching Stone think.** A live trace shows each depth's best move, score and node count, including where Stone changes its mind.
- **Stone's own view.** Scores are labelled "Stone's view", never "best move" or "winning". Later releases can be compared with earlier ones.

## Pages

There are two routes, `/play` and `/analyze`. They share one board component, one move tree and one engine build, and each starts its own worker. Both load their code only when opened, so the home page stays as light as it is now.

```
/play                                         /analyze on a desktop
┌──────────────────────┬───────────────┐      ┌──┬────────────────────┬──────────────────────┐
│                      │ Stone · Club  │      │  │                    │ +0.4 · depth 18      │
│                      │      4:12     │      │  │                    │ 3. ♗b5 a6 4. ♗a4 …   │
│        board         │───────────────│      │▓▓│       board        │──────────────────────│
│                      │ 1. e4  e5     │      │▓▓│                    │ 1. e4  +0.3  e5  +0.3│
│                      │ 2. Nf3 Nc6    │      │▓▓│                    │ 2. ♘f3 +0.3  …       │
│                      │───────────────│      │▓▓│                    │  │ 2. f4 exf4 3. ♘f3 │
│                      │ You    4:47   │      │+0│                    │ 2. …         ♘c6 +0.4│
├──────────────────────┴───────────────┤      ├──┴────────────────────┴──────────────────────┤
│ Takeback · Offer draw · Resign       │      │ Menu · Stop · Back · Forward                 │
└──────────────────────────────────────┘      └──────────────────────────────────────────────┘
```

On a phone, `/play` has the board at full width, with the clocks and a move list that scrolls sideways below it. `/analyze` has its own phone layout, [below](#analyze-on-a-phone). Moves are made by tap-tap or drag. No feature depends on hover.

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
- **Full strength is labelled "depends on your device".** Stone runs slower in a browser than natively (about a third of the speed before the net, not measured since), so the estimated CCRL Blitz figure for the native engine is never quoted for browser play.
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
  - Moves taken back and replaced stand as a variation, commented "Taken back".
  - When the game ends straight after a takeback, by resignation, agreement or time, it ends at the position it ended in. The moves taken back from there stand in a closing comment, such as `1. e4 e5 { Taken back: 2. Nf3 Nc6 } 0-1`, and not in the Lichess link.
- **There are no hints.** Analysis is one click away once the game ends.
- **Resign and draw offers.**
  - Resigning asks for confirmation.
  - Stone scores the offered position with a fresh 50,000-node search and accepts when it is being mated, or, from move 20 or once at least half the piece material is off (queen 4, rook 2, bishop or knight 1), when its own score, from its side of the board, is −0.3 or worse. In a level ending it also accepts at +0.2 or less. A level ending has no queens, and each side has the same pieces: one rook, or one or two bishops and knights, which count alike, with at most four pawns each. In a timed game this second rule applies only while you have at least half as much time left as Stone. It never offers a draw.
  - Threefold repetition, the 50-move rule and insufficient material are claimed automatically.
- **Promotion always shows a picker.** It never queens automatically.
  - As on Lichess, the board dims and the choices stand on the promotion file, from the promotion square back: queen, knight, rook, bishop.
  - A tap anywhere else, Escape or moving focus out of the picker cancels the move. A typed move such as `e8=N` needs no picker.
- **Premoves,** as on Lichess: one at a time, at every level and clock. A premove plays the moment Stone's move shows, if it is still legal; otherwise it is dropped. It costs the time it takes, about none, and earns the increment. A premove to the last rank opens the picker when it is made. The end of the game, a takeback, a new game, a right-click, Escape, or a click on an empty square or one of Stone's pieces clears it, unless the click sets a new premove, which replaces it. While the resign confirmation is open, Escape closes the confirmation first.
- **Play from a position:** set one up by FEN. "Play from here" in Analyze comes later.
- **No visitor rating.** A local win, draw and loss record is kept for each level. A link sends anyone who wants rated games to StoneChessGo on Lichess.
- **The result screen** offers "Analyze this game" once Analyze exists, plus Copy PGN and "Open in Lichess analysis".

## Analyze

The first version runs on the pinned v2.0.0, shows one line, and needs no engine work. It doesn't wait for v2.1.0, which brings [two lines and the settings panel](#two-lines-and-settings-with-v210).

### What the first version does

- **Brings in a game** from Play in one click, or from a pasted PGN or FEN.
- **Shows Stone's score, depth, line and arrow** for the position on the board, live, with the trace of each depth.
- **Grows a tree:** playing a move on the board, or tapping one in Stone's line, adds a variation, and a variation can be deleted.
- **Copies** the PGN, with its variations, and the FEN.

### Scores

- **Scores are Stone's view.** They are always from White's side, with one decimal: `+1.3`, `-0.4`. The label is "Stone's view", never "best move" or "winning".
- **`0.0` means level,** and is shown without a sign, also when a small score rounds to it. **"Draw" is shown only when the position is a draw by rule:** stalemate, insufficient material, threefold repetition or the 50-move rule. An imported game that continues past a threefold repetition or the 50-move mark keeps all its moves, because over the board a player has to claim those draws.
- **Mates** are `#5` when White mates and `#-3` when Black does. Stone shows a mate's line to the end only when it can prove the line from its hash. Otherwise the line is shorter, and the page says "line incomplete".
- **The 50-move clock** is shown from a halfmove clock of 60, as `64/100`, and prominently from 80, because a large score means nothing if the 50-move rule comes first. On a phone it takes the place of the node count.
- **With seven pieces or fewer,** a note at the top of the move list says that Stone has no tablebases, so a large score can still be a draw.
- **The previous position's score and depth stay visible** beside the current ones. Where the row is too short for everything, the node count gives way first. The previous depth gives way only while the 50-move clock shows, in a row narrower than 288 px. The page never computes the difference or calls it a loss: the two scores come from searches of different depths.
- **Depth and nodes** are shown in small type, and only from completed depths. Scores are never smoothed. Seldepth isn't shown, because Stone doesn't report it, and adding it would touch the search's hot path.
- **No win percentage and no WDL.** They need a curve fitted to Stone's own scores, again for each net. Lichess's formula is fitted to Stockfish's scores.

### The eval bar

- A slim vertical bar stands beside the board at every screen size, with White's share on White's side of the board, so it turns when the board is flipped.
- It is level at `0.0` and full at a mate. Between them, White's share is 50% + 50% × s / (4 + |s|), with s in pawns: +1 fills 60% and +4 fills 75%. This is a drawing scale, not a chance of winning, and the page shows no percentage.
- The score is printed inside the bar, at the end of the side that is ahead, in at most four characters: from ±10 on it drops the decimal (`+12`). At a rule draw the bar stands level with no number, and the engine area says "Draw". At checkmate it is full for the winner.
- While a new position waits for its first score, the bar keeps its last height without a number, so it doesn't jump to level at every move. With nothing being searched, it stands level.

### Stone's line and arrow

- **The engine area stands above the board on a phone and at the top of the side column on a desktop.** Its first row holds the score, depth and nodes, then the previous position's score and depth. Each row after it is one line of Stone's, in SAN. The first version has one.
- **The area is a list of lines,** each with its own score, so more lines add rows and change nothing else. Its height is fixed for the number of lines shown, so the board never moves during a search.
- **Tapping the area opens it,** over the move list on a phone. It shows the whole line, each move of which can be tapped to play the line up to it into the tree, and the trace: each depth's move, score and nodes.
- **An arrow** on the board shows the first move of each of Stone's lines. The first line's is in full color and full width, and the others are paler and narrower the further their score is behind it.
  - The gap is measured in points of the eval bar's scale, from the side to move's point of view, so half a pawn counts for much at `0.0` and for little at `+8.0`.
  - **An arrow disappears from a gap of 12 points on,** because its move is no longer a real alternative, and an arrow reads as a recommendation. From `0.0` that is about 1.3 pawns worse. From `+3.0`, a move that keeps `+1.0` still has its arrow, and one that falls to `0.0` doesn't. The line and its score still show. The first line always has its arrow.
  - For the gap only, a mate for the side to move counts as `+10.0`, and a gap below zero as none, so a move that keeps `+8.0` beside a mate still has its arrow. A mate against the side to move counts as an empty bar.
  - Lines with equal scores keep the engine's order, which decides the one in full color.
  - All arrows are redrawn together, once every line of a depth has arrived.
- **Every result belongs to the position it was searched for.** Stepping to another position clears the arrow and line at once, and output from the old search is discarded.

### The move list

- **Numbered rows of two columns,** White and Black, on phones and desktops alike. The current move is highlighted and kept in view, and tapping a move goes to it. An imported game opens at its start, and the list marks where the game ended, because analysis saved with it can carry the main line past its last move.
- **Pieces are figurines,** drawn as images and not as Unicode characters, which some phones show as emoji. Pawn moves have no symbol, as in ordinary notation: `e4`, `exd5`. Each move's accessible name says it in words, with its score: "2. knight f3, plus 0.3 at depth 18".
- **A move has a score only if Stone searched the position after it while the visitor was there.** It stands after the move in small grey type. Other moves show nothing: the first version doesn't search the game in the background.
  - The tree keeps the score with its depth, and the result from the deepest search of that position. Going back to the move shows both in the engine area at once, until a new search passes that depth. That is how a phone shows a score's depth.
- **Variations stand beneath the move they replace,** indented, in smaller type, as running text with move numbers and the same small scores.
  - The main line resumes on a new row. After a variation on White's move, the row shows `4. …` and then Black's move.
  - Each level of nesting adds 12 px of indent and its own vertical rule on the left. From the fourth level on, the indent stops growing and the variation stands in parentheses, so a deep tree never runs out of width.
- **Editing:**
  - A move that is already in the tree is followed, not added again. A new move at the end of a line extends it. Any other new move starts a variation, after those already there, and never replaces the main line.
  - "Delete variation" in the menu removes the current variation from its first move on, and goes to the move before it. The main line can't be deleted. Promoting a variation comes later.
- The arrow keys step through the current line.

### Analyze on a phone

```
┌────────────────────────────────────┐
│ +0.3 · depth 18 · 2.1M    was +0.2 │  engine area
│ 5. d3 d6 6. O-O O-O 7. ♖e1 …       │
├──┬─────────────────────────────────┤
│  │                                 │
│▓▓│              board              │
│▓▓│                                 │
│+0│                                 │
├──┴─────────────────────────────────┤
│ 3. ♗c4   +0.3      ♗c5   +0.2      │  move list,
│ 4. c3    +0.2      …               │  scrolls
│  │ 4. b4 ♗xb4 5. c3 ♗a5            │
│ 4. …               ♘f6   +0.3      │
├────────────────────────────────────┤
│  Menu    Stop/Go deeper    ‹    ›  │  fixed bar
└────────────────────────────────────┘
```

- **The workspace fills the screen:** engine area, board, move list, and a bar fixed to the bottom with Menu, Stop or Go deeper, Back and Forward. The menu holds flip, paste, copy PGN, copy FEN, delete variation, the move entry field and the page's introduction.
- **The site header scrolls away on this page,** instead of staying on top as it does elsewhere. With it on top, a small phone would have room for one row of moves.
- **Widths.** The page's side padding drops from 16 to 8 px. The eval bar takes 24 px, the narrowest that holds `+0.8` or `#-12` in 10 px type, and its gap 4 px. The rank numbers take about 10 px, as on `/play`.

| Screen width | Board | Square |
|---|---|---|
| 390 px | 336 px | 42 px |
| 375 px | 321 px | 40 px |
| 360 px | 306 px | 38 px |
| 320 px | 266 px | 33 px |

- **Heights.** The engine area takes 26 px a row: 52 px with one line, 78 px with two. The file letters take 14 px, the bottom bar 48 px and the gaps 16 px. A row of moves is 32 px. The visible heights are estimates with the browser's own bars showing, to be checked on real phones.

| Visible screen | Rows of moves, one line | Rows of moves, two lines |
|---|---|---|
| 390 × 664 px | 4, or 6 with the header scrolled away | 3, or 5 |
| 375 × 553 px | 1, or 3 | 0, or 2 |
| 360 × 560 px | 2, or 3 | 1, or 3 |

- The move list is never shorter than two rows. Where that doesn't fit, the page scrolls: on the 375 px phone with two lines, the header has to scroll away before the list shows.
- The bottom bar stays clear of the phone's own home indicator.
- Landscape isn't designed for in the first version: it must work, by scrolling.

### When Stone searches

- **Each search is `go infinite`, ended by the page's own timer:** 60 seconds on a desktop, and 20 on a phone, a device whose pointer is coarse. `go movetime` doesn't fit, because a timed search may end at half its time, and ends at depth 1 when there is only one legal move.
  - **The time counts from Stone's first line,** so a slow download doesn't use it up.
  - **These caps are provisional** until the speed, and the depth after 5, 20 and 60 seconds, are measured over about 20 positions on a desktop and a real phone.
- **"Go deeper"** replaces Stop once a search has ended, and searches the position for the same time again. The search starts at depth 1 on a warm hash, so the page keeps the old result until the new one passes its depth.
- **Going to another position starts a search,** once the visitor has stayed there for 150 ms, so stepping quickly through a game starts none.
  - **A position already searched for its full time isn't searched again.** Neither is one with a proven mate. Both show their stored result as ended, and "Go deeper" still searches the first kind again.
  - A position whose search was cut short is searched again.
- **Stop means stop:** after it, going to another position shows stored results and starts nothing, until the visitor presses "Go deeper".
- **A hidden tab stops the search,** and nothing resumes by itself when the tab is shown again. Going to another position then starts a search as usual, so a visitor who switches apps for a moment needn't turn Stone back on. If Stop was pressed before, it still holds. A game opened in a hidden tab, where no search has started yet, starts its first one when the tab is shown.
- **A mate ends the search early,** when its line is complete and ends in checkmate, and the depth has reached 2N + 7 for a mate in N by the side to move, or 2N + 8 when the side to move is being mated. By 2N + 7 Stone finds the shortest mate at every position of its own mate tests. The second figure allows for the one extra ply, and those tests don't cover it.
  - Once the result shown is such a mate, searching longer is of no use, so "Go deeper" is hidden there.
- **Finished positions are not searched:** checkmate, and the rule draws. A game that ended by resignation, time or agreement can be searched at its last position.
- **What Stone is sent:** the game's starting position, the standard start or the imported FEN, plus every move since, never the current FEN alone, so repetition history and the halfmove clock survive.
- The hash is kept from position to position. A new game or a new import clears it with `ucinewgame`.

### Before it goes live

- **On a real phone:**
  - `stop` to `bestmove` within 50 ms at the 99th percentile. In headless Edge on a desktop it was 16 to 18 ms in December 2026, before the net. It is measured again on the pinned release.
  - nodes per second, and the depth after 5 and 20 seconds;
  - memory: ten minutes of stepping through a game without the browser reloading the page;
  - warmth and battery over the same ten minutes, judged by the project owner.
- **Until then** `/analyze` is not in the navigation or the sitemap, asks search engines not to index it, and nothing links to it.
- **When it goes live, Analyze takes Roadmap's place in the site header,** in the same change, so the header has as many links as before and still fits a phone. The roadmap stays on the home page, and `/#roadmap` still opens it.

**Acceptance cases:**

| Case | Position or action | Expected |
|---|---|---|
| Wrong bishop | `7k/7P/8/4K3/8/3B4/8/8 w - - 9 113` | The tablebase note; a large score is never called winning, and never "Draw" |
| Two knights | king and two knights against king | The tablebase note; not "Draw", because no rule ends the game |
| Queen against rook | `8/8/3Q4/2r5/8/2k5/4K3/8 b - - 0 80` | The tablebase note; White's score is positive with Black to move |
| Stalemate | `7k/5Q2/6K1/8/8/8/8/8 b - - 0 1` | Accepted, "Draw", no search |
| Threefold | repetition through the game's moves | "Draw" on the third occurrence, no search |
| 50-move rule | halfmove clock at 99, then 100 | Prominent at 99, "Draw" at 100; a checkmate on the 100th ply stands |
| Game continued past a draw | a PGN that goes on after a third occurrence | Every move imports; "Draw" shows only where the rule applies |
| Mates | White and Black mating, each with either side to move | The sign, bar and line follow White's view |
| Several lines | one good move, with a second line far behind | One arrow; both lines and scores show |
| Moves | underpromotion and en passant | Played, listed and copied correctly |
| Refused input | an illegal FEN, a Chess960 game | A plain message, and the current game stays |
| Quick stepping | Back and Forward held during a search | No score, line or arrow from another position |

### Two lines and settings, with v2.1.0

Engine v2.1.0 adds MultiPV. Once the site pins it, `/analyze` shows two lines by default and has a settings panel, opened from the menu.

| Setting | Choices | Default |
|---|---|---|
| Lines | 1 to 5 | 2 |
| Search time | 20 s, 60 s or 5 minutes; on a phone 10, 20 or 60 s | 60 s; 20 s on a phone |
| Hash, on desktops only | 16, 64 or 256 MB | 64 MB |
| Arrows | on or off | on |
| Eval bar | on or off | on |

- **Settings are saved in the browser.** A stored value the page doesn't know falls back to its default.
- **The cost of more lines is measured first,** in the WebAssembly build, on a desktop and a real phone: the nodes and time two and three lines need to reach the depth one line reaches. More lines make the first one shallower in the same time. Two lines are the default on a phone as well. If the measurement shows that the second line costs a phone too much depth, that default goes back to the project owner before the release.
- **The first line may differ** between one line and several, even at the same depth. The page doesn't promise that they match, and the panel says that more lines search less deeply.
- **The lines shown always come from one completed depth.** The bar and the scores in the move list come from the first line. A position with fewer legal moves shows fewer lines, and the area keeps its height.
- **On a phone, two lines stay above the board.** With more, the rest show when the area is opened, so the board keeps its place.
- **A new number of lines** restarts the search of the current position, and keeps the hash.
- **A new hash size restarts the worker,** because WebAssembly memory never shrinks. The engine's hash is lost, but the scores in the move list stay. Phones keep 16 MB and don't show the setting: a larger hash risks the browser closing the page, and gains little in a short search.
- **No search runs without an end,** so a tab left open can't drain a battery. The longer times are kept only if the phone stays within its warmth and battery check at 60 seconds.
- **Turning the eval bar off** gives its 28 px to the board on a phone. The score stays in the engine area.
- **There is no threads setting,** because Go's WebAssembly has no threads.

### Later

- **Promoting a variation.**
- **"Play from here",** which starts a game in Play from the position on the board.
- **Full-game review.** It will show marks (?!, ?, ??) and an eval graph, labelled "Stone's view, N nodes", and no accuracy percentage.
  - Accuracy scores swing with the engine and the depth, and visitors would set them beside Chess.com's.
  - The net it waited for is here. It now waits to be checked on the bot's games against our Stockfish review.
- **WDL,** once a curve is fitted to Stone's own scores for the net in use.

## Bringing games in and out

**In the first version:**

1. **A finished game against Stone,** in one click. Play hands the PGN over in the tab's session storage, so it survives a reload and never leaves the device. Takebacks arrive as variations, except those in the closing comment, which the import drops like any comment.
2. **Paste PGN or FEN,** in one box.
   - Variations are kept. Comments, `[%clk]` included, and NAGs are dropped, and the page says so when a game had any.
   - `0-0` and the SetUp/FEN tags are accepted. Of several games, the first is taken, and the page says so.
   - An illegal move ends its line there, and the message says where it is. The rest of the game is kept.
   - Illegal FENs are rejected with a plain message. A finished position is accepted, unlike in Play, which refuses it as a start.
   - An en passant square is kept only where an en passant capture is legal.
   - Chess960 and other variants are refused as unsupported.
   - An oversized paste is refused. chessops' `parsePgn` has no limit, so the import uses its `PgnParser`, which does.
3. **Copy PGN,** with its variations, the headers it was imported with and an Annotator tag naming "Stone vX.Y.Z (browser)", and **copy FEN.**

**Later:**

- **Share links,** with everything in the fragment, which browsers never send to a server. A game in the query string would reach our server's logs.
- **A Lichess game URL or ID,** through Lichess's public export API. That request joins the same one-at-a-time queue as the live card.
- **StoneChessGo's last game,** from the Lichess card.
- **`[%eval]` comments in the exported PGN,** Lichess-style, with the depth or nodes used.
- **Saved games,** in the browser's own storage.
- **Uploading a .pgn file,** with a game picker.
- **A Chess.com picker** of the visitor's recent games. Chess.com's public API lists games by username and month, not by game ID, so a single game can't be imported from its URL.

## How Stone runs in the browser

Stone is compiled from Go to WebAssembly (`GOOS=js GOARCH=wasm`) and runs in a Web Worker. Chad measured it on 17 December 2026, at commit 97069f0 with Go 1.27.4. An SPRT was running on the same machine, so the absolute speeds are under load. The speed ratios come from interleaved runs.

**The speed, start-up and memory below predate the net.** v2.0.0 evaluates with a net, and its WebAssembly build runs the net's scalar code, so none of these figures describes the engine the site runs now. They are measured again before `/analyze` goes live, and aren't quoted to visitors.

| What | Result, before the net |
|---|---|
| Bench node count | identical to native (3182378) |
| Speed | 1.07M nodes/s in an Edge Web Worker, 1.24M in Node, against 3.88M native: about 0.3× |
| Download | 3.16 MB raw, 905 KB gzip, 688 KB brotli; v2.0.0 is 3.92 MB raw, 1.24 MB gzip |
| Start-up | 87–110 ms from a new worker to `uciok` (desktop, warm cache) |
| Memory | about 41 MiB with a 16 MB hash, about 90 MiB with 64 MB |
| `stop` during a search | 16–18 ms at the 99th percentile in headless Edge (18 December 2026), with a pause every 16 ms |
| SIMD for the net | Go 1.27's archsimd (GOEXPERIMENT=simd) reaches WebAssembly SIMD: about 11× faster than scalar Go on a 1024-lane int16 add-and-subtract, the accumulator's core operation (144 ns against 1570 ns). v2.0.0's WebAssembly build doesn't use it |

The approaches considered:
- **Server-side engine: rejected.** It costs one server core per visitor, and it opens a door to abuse.
- **WASI build: rejected.** It needs a shim and blocking input in the browser.
- **TinyGo: deferred.** It adds a second, unpinned toolchain and has no archsimd. It is worth one measurement later.

**The hash** is 64 MB on desktop and 16 MB on phones, fixed when the worker starts. Go's WebAssembly memory never shrinks, so changing the size restarts the worker.

**The worker** runs the engine's own browser entry point, `cmd/stone-wasm`, which passes UCI lines in order through postMessage.
- Each completed depth arrives as one info line while the search runs, so the trace streams live.
- The search pauses every 16 ms and lets the browser deliver messages, so `stop` and `position` reach it mid-search.
- A `position` or `go` sent without `stop` ends the running search first. The old search still sends one bestmove, which the page discards.
- In Play, a takeback or resign during Stone's turn ends the worker and starts a new one, from a module compiled once. Analyze sends `stop` and keeps the worker, and with it the hash.
- From v2.1.0 the engine will repeat its last completed depth in one more info line when a search ends. The page accepts a repeated depth.

**Everything Analyze needs is in v2.0.0:** the pause, `go infinite` and `stop`, a hash kept between positions, and mate lines walked on through the hash. The engine's tests specify each of them for the website, in `internal/uci/website_test.go`.

`scripts/build-engine.sh` builds the tag pinned in `src/engine/pin.json`, copies the same toolchain's `wasm_exec.js`, and checks the bench node counts and the release's hashes. Its output in `public/engine/<tag>/` is committed.

**Licences.**
- The MIT engine ships inside the GPL site.
- `wasm_exec.js` keeps its BSD notice.
- chessops (GPL-3.0, from Lichess) parses PGN and FEN and generates legal moves for the board.

**Accessibility.** Chessground has no ARIA support, so the move list is the accessible record. Moves can be entered from the keyboard. Engine output is announced through a live region when a search ends, not at every depth.

## Build order

`/play` is live, and the engine's browser stop ships in the pinned release. `/analyze` is built in this order, one pull request each:

1. **This specification.**
2. **The engine client:** `stop`, depths streamed with their nodes and line, and a parser that reads them. Play uses the same client, so its tests and one browser game must pass.
3. **The tree and import:** variations added without replacing the main line, deletion, a score on each move, and PGN and FEN import, with fuzz tests.
4. **The analysis controller:** what is searched and when, the time caps, stored scores and discarded stale output, tested with a fake worker and without a page.
5. **The page, unlinked:** board, arrow, eval bar, engine area and bottom bar, with moves played on the board and a plain list of the current line.
6. **The move list:** two columns, figurines, scores and nested variations, on phones and desktops.
7. **Paste and copy,** and "Analyze this game" on Play's result screen, which stays off until the page is live.
8. **Going live,** after the phone measurements: the final time caps, the header link, the sitemap, and "Analyze this game" turned on.
9. **Two lines and the settings panel,** with the v2.1.0 pin. Play and Analyze share one pinned engine, so the pin waits until Play's levels are set again for v2.1.0's net.

**Later:**
- what "Later" lists above for Analyze and for imports and exports;
- `searchmoves`, only if Analyze shows a need;
- a WebAssembly SIMD build of the net, with the scalar code as its fallback;
- Chess960, once the engine supports it;
- comparing releases from the first wasm release on, starting with "Play an older Stone";
- a measurement of TinyGo;
- openings sampled from our CC0 book.

Never:
- pondering in the browser, which burns the visitor's CPU;
- threads in the browser, which Go's WebAssembly does not have;
- a visitor rating;
- a server-side engine.
