# Hawthorn garden review

**Strict result — failed on four checks.** The signed 1920 × 1080 Metal frames show both flower beds and the curved wall on both sides of 795 m. All appearance checks passed. Running `node scripts/field/hawthorn/garden/check-garden.mjs output/hawthorn-release Hawthorn ground` returned exit 1 with the original thresholds.

Use `output/hawthorn-release-front/gables-{4,6}-front-{in,out,return}.png` in that order. For the wall use `output/hawthorn-release-deck/gables-7-deck-{out,in,return}.png`. The cameras straddle 794.9 and 795.1 m. The return repeats the first pose.

| Projected region | Mean change first crossing | Mean change back | Mean change same pose | Pixels changing by >15, first / same pose |
| --- | ---: | ---: | ---: | ---: |
| 4 path flowers | **5.830** | 1.657 | 5.497 | 75 / 69 of 1,215 |
| 6 path flowers | **5.130** | 1.256 | 4.950 | 58 / 52 of 1,095 |
| 6 perennials | **5.138** | 1.862 | 4.734 | 219 / 194 of 4,096 |
| 7 rear wall 1989 | 4.156 | 0.874 | 4.386 | 241 / **273** of 3,412 |

The mean uses the maximum absolute channel difference per pixel, on a 0–255 scale. Three means exceeded 5. The wall’s identical-pose change was 8.0012%, just above the 8% limit. The same-pose variation was similar to the first crossing and larger than the trip back. This is consistent with frame-to-frame variation, but these samples do not establish its cause.

Across the entire target masks, changed shares fell from 74.05%, 72.23% and 99.60% in Gables to 4.59%, 3.68% and 7.06% in Hawthorn. Masks follow each build’s ground height.

**Visible remaining cut.** At house 4591 the bed right of the red door disappears in `gables-8-front-out.png` and returns in `gables-8-front-return.png`. In the rectangle starting at (1155, 838), 240 × 110 pixels, 4,675 pixels changed on exit and 4,674 on re-entry, versus 508 between identical poses. The lamp, door and path remain. This bed falls outside the three targeted parcels.
