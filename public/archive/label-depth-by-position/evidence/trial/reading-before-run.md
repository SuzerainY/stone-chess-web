# How the trial's result will be read

Written 2026-12-28 13:34:01 -0600, before the trial ran and before any of its output existed. The trial's rules, code and samples are unchanged (reviewed.sha256, reviewed-examples.sha256).

- **What changed since the rules were fixed:** the 12-seed match test ended at 13:26:13 -0600 on 2026-12-28. Nets trained on 20,000-node labels beat nets trained on 5,000-node labels by a mean of +47.72 nElo (95% interval +39.53 to +55.91). 20,000 nodes are therefore the uniform limit for later nets.
- **What the trial still measures:** which signals, known from the 5,000-node search and the board, pick the positions whose label error falls most from 5,000 to 20,000 nodes.
- **How we will use it (Murphy's proposal, adopted by Angela):** as a hypothesis only. Positions that gain most from 5,000 to 20,000 nodes may also be those that gain from more than 20,000. The trial does not test this.
- **What would test it:** a separate experiment beyond 20,000 nodes, with its own rule written before it runs. Any match of depth by position is played against a uniform limit at the same mean nodes.
