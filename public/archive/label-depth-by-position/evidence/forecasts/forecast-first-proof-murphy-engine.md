# Engine team Murphy: forecast for the first proof (HCE labels, 5,000 against 20,000 nodes)

Written on 2026-12-28, before anyone had seen a gain by type, a judged value or a new net. It does not change forecast-murphy-engine.md. I have not opened the website Murphy's forecast under either of its names.

## Labels

These figures are on plan.md's yardstick: 4 games by net 1 at 20,000 nodes from each position.

**The quantity:** a type's gain per position beyond its context. That is the drop in absolute win-chance error against the judged value, from the 5,000-node label to the 20,000-node label, minus the mean drop in the position's phase × men × material cell. It is measured on the confirming half.

**Most gain beyond context,** in my expected order:
1. safe-checks
2. king-in-center
3. thin-shield
4. advanced-passer
5. pawn-on-seventh
6. queen-ending
7. kings-opposite-wings
8. open-center
9. imb-queen-v-two-rooks, if it is choosable

**Least gain beyond context,** with the gain at or below zero:
- locked-center
- symmetric-pawn-files
- opposite-bishops
- rook-ending
- minor-ending
- extra-piece-ending
- edge-few-pawns
- doubled-isolated

**Everything else:** within about ±30% of its cell's mean.

| Outcome | Forecast |
|---|---|
| Types passing the movement null after Holm | 2 to 6; most likely safe-checks, king-in-center and thin-shield |
| Chosen set's share of the total gain (it covers 25% of positions) | 30-42%, central 35%. A random context-matched set holds about 25% |
| Rule 1 passes | 60% |
| Spearman correlation between the 20,000 and 80,000 judges' type rankings | 0.7-0.9 (the unsettled bar is 0.6) |
| Old games' results (reported only) | the same top three, with every gain shrunk by about a third |

## Strength

Gain over each seed's 5,000-node net, and share of +47.72:

| Side | Range | Central | Central share |
|---|---|---|---|
| R, a random 25%, context-matched | +9 to +17 | +13 | 27% |
| T, the chosen types | +12 to +24 | +17 | 36% |
| S, the swing's top 25% | +18 to +35 | +26 | 55% |

Direct matches:

| Match | Range | Central | Chance its rule passes |
|---|---|---|---|
| T against R | 0 to +10 | +4 | 40% |
| S against R | +6 to +20 | +12 | 85% |
| T against S | | -9 | S ahead: 80% |
