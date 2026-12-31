# Types whose gain is partly known before the registered run

Written by Murphy on 2026-12-29. It covers position types 1.0.0 (tag `position-types-v1.0.0`, fingerprint c0b347b06a53…), from the rules alone.
- gain-by-type.txt was not reopened for this list.
- The groups already seen are three: number of men, number of legal moves, and size of the score.
- A result for a type listed here is partly a re-reading of a group already seen. The registered run's analysis must mark it "partly known" and must not count it as a new finding.

## Number of men (follows from the rules)

- **Identical to a seen group:** men-2-5, men-6-7, men-8-plus.
- **Forced into men-8-plus, or nearly, by their own clauses:**
  - locked-center: two rams and at most one empty file mean at least 7 pawns.
  - symmetric-pawn-files: at least 4 pawns each.
  - king-in-center: pieces worth more than 31 points.
  - kings-uncastled: phase 17 or more.
  - phase-middlegame: phase 17 or more needs at least 5 pieces, so at least 7 men.
- **Pushed toward few men:**
  - phase-pawn-ending and phase-endgame.
  - The four endings: rook-ending, minor-ending, queen-ending, rook-and-minor-ending.
  - extra-piece-ending and edge-few-pawns.

## Number of legal moves (follows from the rules)

- **Overlaps the lowest moves group by definition:** few-moves (12 legal moves or fewer). The overlap is exact if that group's cut is 12.
- **Usually few moves:** phase-pawn-ending, and men-2-5 (kings and a handful of units).
- **Usually many moves, and rarely few-moves:**
  - safe-checks: at least 3 checking moves.
  - phase-middlegame and kings-uncastled.

## Size of the score (usually large; my judgment, not a rule)

- material-edge-3plus and material-edge-2: the material itself.
- extra-piece-ending.
- edge-few-pawns. Its scores are large or near zero, and seldom in between: it is the home of the drawn endings with extra material.
- pawn-on-seventh and advanced-passer.
- safe-checks, thin-shield and king-in-center: attacks, where the score swings.
- few-moves: forced or squeezed positions.
- men-2-5: most of these positions are decided.

## Not covered by any seen group

These types are the ones whose gains would be new:
- material-level, queens-off, bishop-pair-edge, opposite-bishops, the five imbalances;
- open-center, isolated-queen-pawn, backward-pawn, doubled-isolated, space-edge, opposite-majorities;
- kings-opposite-wings, outpost, phase-late-middlegame.

They still correlate weakly with the groups above. The run reports them both raw and adjusted for men and score.

## Added by Angela, 2026-12-29

These two join the partly known types. I had seen the earlier figures, so this only widens the list; nothing is removed from it.
- **material-level:** level material goes with a small score, as material-edge-2 and material-edge-3plus go with a large one.
- **phase-late-middlegame:** phase falls as men leave the board, so all four phases track the number of men.

## Under position types 2.0.0 (Angela, 2026-12-30, before the run)
The run uses 2.0.0. Only kings-uncastled tags differently, and it still needs phase 17 or more, so it stays partly known. Nothing else on this list changes.
