# token-radar-01

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/guoy600011/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/guoy600011/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar whose pricing formula was fitted, not picked. Every candidate term had to earn its place on a leave-one-out test over the 128 protocols in the snapshot whose token already trades: price each from the other 127, compare with the market cap it actually carries. Category multiples, seven-day growth, age and chain breadth all failed to beat the plain global median out of sample. One term survived — large books trade at thinner multiples — so the shipped price is `implied = TVL x 0.2138 x (TVL / median peer TVL) ^ -0.30`, a 24% cut in median held-out error against the fuller model it replaced. The validation table is computed by the code at build time and printed on the dashboard, next to the honest caveat that even the winning formula typically misses a live cap by about x3.4: this is a tested ranking, not an oracle.

The board ranks 198 pre-token protocols in three lanes — the full 40-protocol watchlist, early finds at or above $50M of TVL, and the long tail — each with a six-step farm plan built from its own category, chain, TVL and age, plus a launch base rate (the shrunk share of its category that already carries a token; context only, it never moves a price). The other pre-token protocols in the snapshot are accounted for, not hidden: wrappers, bridges and exchange books of tokens that already trade are excluded as non-launches, with the counts on the page. The dashboard is static, sortable and filterable, with a detail view per protocol whose recompute matches board.json to the dollar, and a Live tab showing the peer set at market prices.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=t0stft27&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
