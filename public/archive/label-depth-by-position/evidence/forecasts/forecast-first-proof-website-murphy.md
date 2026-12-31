# Forecast: first proof of depth by type (website session's Murphy)

Written 2026-12-28 at 15:09 -0600, before reading the plan.

**What I have not seen:** I have not opened handoff/depth-by-type/ or any forecast by the other Murphy. No gain or error by position type has been seen.

**What I have seen,** all for 5k to 20k HCE labels against results of 5,000-node games:
- gain by men, by pseudo-legal move count and by 5k score size (gain-by-type.txt). In particular, 6 to 10 moves with 13 or more men showed a 7.8% cut, against 1.59 to 3.47% for the 13 to 28 men rows.
- concentration and the null model;
- the trial's signals on held-out games:
  - swing top 10% / 20% / 30%: 47.9 / 60.1 / 68.5% of the gain;
  - few men and few legal moves: no better than random as pickers;
- the 12-seed result: +47.72 nElo;
- type shares, from boards only (taxonomy.md section 7).

Forecasts that lean on these figures are marked (informed). List: the frozen taxonomy.md, c0e887e2..., 30 specific types.

## 1. Each specific type's mean gain beyond its context cell

The cell is phase band × men bucket × material level. Gain is the fall in squared error from the 5k to the 20k label, at scale 145, against results of 5,000-node games, on the confirming half.

| Type | Beyond its cell | Conf. | Reason |
|---|---|---|---|
| safe-checks | above | high | Perpetuals and mating nets settle with depth; 5k-game results reward seeing them. |
| thin-shield | above | high | Forcing attacks on a bare king. |
| king-in-centre | above | medium | Forcing play on open central lines. |
| kings-opposite-wings | above | medium | Pawn-storm races decided by tempo. |
| pawn-on-seventh | above | high | Promotion tactics, short and forcing. |
| advanced-passer | above | medium | Promotion tactics with pieces on. |
| few-moves | above | medium (informed) | Within a cell, few moves means forced lines and zugzwang; the 13+ men data hint at this. |
| imb-piece-for-pawns | above | medium | Pawns racing a piece. |
| open-centre | above | low | Active pieces, concrete tactics. |
| queen-ending | above | low | Perpetual check and queening races; 5k play noise may hide it. |
| imb-queen-v-two-rooks | above | low | Concrete checks and doublings; rare, so noisy. |
| opposite-majorities | near | low | Races, but 5k games misplay them, so results are noisy. |
| rook-ending | near | medium | Mix of drawn-ending knowledge and checks or races. |
| rook-and-minor-ending | near | low | Mixed technique and tactics. |
| imb-exchange | near | low | Compensation mostly positional. |
| imb-rook-v-bishop-and-knight | near | low | Technique and loose pieces in equal measure. |
| imb-queen-v-three-minors | near | low | Too rare to call. |
| isolated-queen-pawn | near | low | Dynamic against static. |
| kings-uncastled | near | low | Mostly early or quiet positions; some attacks. |
| extra-piece-ending | below | medium | Usually decided already; the win chance barely moves. |
| edge-few-pawns | below | high | Drawn endings misjudged at both depths. |
| opposite-bishops | below | high | Fortresses that more nodes don't see. |
| minor-ending | below | medium | Fortress and wrong-bishop knowledge. |
| locked-centre | below | high | Slow plans beyond any horizon. |
| symmetric-pawn-files | below | medium | Quiet, drawish. |
| backward-pawn | below | low | Static weakness. |
| doubled-isolated | below | low | Static weakness. |
| space-edge | below | low | Slow strategic plus. |
| outpost | below | medium | Positional, depth-insensitive. |
| bishop-pair-edge | below | medium | Long-term plus. |

## 2. Choice of types (about 25% of positions)

The top types by the measure, added until about 25% is covered: safe-checks, thin-shield, pawn-on-seventh, advanced-passer, few-moves, king-in-centre, then kings-opposite-wings if the union is still short.

## 3. Fairness check

New games by net 1 at 20,000 nodes or more, from 30,000 chosen and 30,000 cell-matched positions outside the set. **Does the chosen set still gain more?** I give it probability **0.60**.
- Against it: the 5,000-node bias favours the attack types, and a stronger judge will defend better.
- For it: the promotion and perpetual types should keep gaining.

## 4. Matches at fixed nodes

Each side has about 25% of positions at 20k, with the same count deepened in every cell.

| Comparison | Central | Range | P(> 0) |
|---|---|---|---|
| T against R | +3 nElo | −4 to +12 | 0.65 |
| S against R | +8 nElo | −2 to +18 | 0.80 |

Each side's share of the full +47.72 nElo:

| Side | Central | Range |
|---|---|---|
| R | 35% | 20 to 50% |
| T | 40% | 25 to 55% |
| S | 50% | 30 to 65% |

Confidence is low on all of these. Mixed depths may cost a little through the scale difference, and the most tactical labels are the least learnable.
