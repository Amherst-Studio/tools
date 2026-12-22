# Cherry Lane at 795 m

The control used Amherst Bend. The candidate used Amherst Gables. Both were native macOS Metal players capturing 1920 × 1080 offscreen in clear weather. These are deliberately magnified inspection views. They measure the visible switch in the recorded scenes. They provide no frame-time or real-world accuracy guarantee.

The signed source pack under `.source-versions/bend-release-01` and `scripts/field/bend/distance/counts.json` supply the seven envelopes. `check-views.mjs` checks their digests and projects their triangles with a depth buffer. It samples one pixel per 2 × 2 square. Subregions use class interiors with four matching neighbours. All pixels come from the native screenshots. A tree, shrub or other object can obscure part of a projected region. No candidate pixels are removed by colour or by magnitude of change.

## Replaying the measurements

From the project root, use the same `front.csv`, `deck.csv` and `stair.csv` with the two signed players. Use a new candidate prefix for each fresh run. Keep the existing control captures.

```sh
node scripts/field/gables/check-views.mjs --control --stair
node scripts/field/gables/check-views.mjs output/gables-release --stair
```

The front triplets go from 794.9 m to 795.1 m and back. Deck and stair triplets approach in reverse. Both outgoing and incoming views are compared against the original Bend inside view, plus each pair and the matching return. The report shows percentages below as the share of projected samples whose largest 8-bit channel change exceeds 15. The command reports fractions. “Near” and “far” in the output mean the two sides of that cutoff. Values are rounded.

| Packet | Front envelope, Bend → Gables | Deck, Bend → Gables |
| --- | ---: | ---: |
| 1 | 49.16% → 1.54% | 99.73% → 1.45% |
| 3 | 42.39% → 0.61% | 99.21% → 0.08% |
| 4 | 80.31% → 1.95% | 88.26% → 0.44% |
| 5 | 40.04% → 1.24% | 99.85% → 1.02% |
| 6 | 62.33% → 2.17% | 99.41% → 0.95% |
| 7 | 58.23% → 0.99% | 99.20% → 3.07% |
| 8 | 59.76% → 1.43% | 59.18% → 3.01% |

In Gables none of the 14 sampled roof interiors exceeded 15 in the crossing comparison. The largest front siding change was 0.69%. Three solar-panel regions across packets 3 and 7 peaked at 0.12%. The most noticeable remaining return difference was 3.48% of packet 7's deck samples.

## What to inspect

- Compare `gables-4-front-out.png` from each player. The red hipped roof and both storeys are retained in Gables.
- Compare `gables-7-deck-out.png`. The deck, rails and solar panels now persist. The curved yard border still retires. Flower beds, shrubs and parts of neighbouring lots can still pop, notably in `gables-4-front` and `gables-6-front`.
- Packet 8's rear stair is partly covered by a tree. `gables-8-landing` supplies an additional clear view of the stair and rail. The extreme side angle `gables-8-stair` tests the camera return only. The original shallow `rear.csv` is not an acceptance set because trees hide several houses.
- At street height `output/gables-release-road/bend-eye-2454.png` still shows paving above the centre of the lowest porch step. That issue was present on Bend. This pass preserves the old authored geometry, including its remaining survey and detail discrepancies.
