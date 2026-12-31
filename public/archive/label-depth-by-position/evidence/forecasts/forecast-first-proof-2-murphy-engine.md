# Engine team Murphy: forecast for the first proof, draft 2 design

Written on 2026-12-28, before anyone had seen a gain by type, a judged value or a new net. It doesn't change the two earlier forecast files. I have not opened the website Murphy's forecast.

## Step 1

**The quantity.** For each choosable type, on the confirming half:
- the gain is the squared win-chance error of the 5,000-node label against the old game's result, minus that of the 20,000-node label (win-chance scale 145);
- "beyond context" means minus the mean gain of the position's phase × men × material cell.

It is given here as a multiple of the overall mean gain per position, g (the trial measured about 0.0019).

**Most gain beyond context,** in expected order:

| Type | Gain beyond context |
|---|---|
| safe-checks | +0.6g to +1.5g |
| king-in-center | +0.5g to +1.2g |
| thin-shield | +0.4g to +1.0g |
| open-center | +0.2g to +0.7g |
| kings-opposite-wings | +0.2g to +0.6g |
| advanced-passer | +0.1g to +0.6g |
| queen-ending, if choosable | +0.1g to +0.8g |

**Least gain beyond context:**

| Type | Gain beyond context |
|---|---|
| locked-center | -0.3g to -0.8g |
| symmetric-pawn-files | -0.3g to -0.7g |
| opposite-bishops | -0.2g to -0.6g |
| rook-ending | -0.2g to -0.6g |
| minor-ending | -0.1g to -0.5g |
| extra-piece-ending | -0.2g to -0.7g |

**Why these may shrink.** The old results come from 5,000-node play, and that judge penalises the deeper label where that play errs. That happens most in tactical positions and in conversions, so the gains of the tactical types come out smaller than they really are.

**Types that differ.** Under the minimum-size rule I proposed (|gain beyond context| ≥ 0.2g, with Holm), I expect 10 to 18 of about 30 choosable types to differ.

**The chosen set** covers 25% of positions. Its share of the total gain on the confirming half is 31-40%, centred on 35%.

## Step 2

Step 2 judges the chosen set against matched positions with new net-1 games. Chance it passes: 75%.

## Step 3

**Gain over each seed's 5,000-node net, as a share of +47.72:**

| Side | Share, central | Range |
|---|---|---|
| R, random positions | 27% (+13) | +9 to +17 |
| T, chosen types | 33% (+16) | +11 to +23 |
| S, swing, matched by cell | 48% (+23) | +16 to +32 |

Matching S cell by cell removes the swing's lean toward middlegame cells, so S's share is lower than in my first forecast.

**Direct matches:**

| Match | Central | Range | Chance of passing |
|---|---|---|---|
| T against R, 64 seeds | +3 | 0 to +9 | 60% |
| S against R, 12 seeds | +10 | +5 to +18 | 80% |
