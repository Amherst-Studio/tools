# Pine Street and Eastman Lane traffic checks

Run from the game root. The original 3.2 m Linden and 2.5 m Brook captures are controls. Their read-only `motion.py` tests still run. The new test rejects the old speed behavior on both runs.

* `.cache/alignment/tools/bin/python -B scripts/field/brook/arclength.py` checks both controls, then runs the numerical rehearsal. `replay.py` also samples 60 and 120 Hz. No capture is generated.
* `python3 -B scripts/field/brook/arclength.py output/brookside-release-traffic` checks a real new player capture from `-amherstTest -offscreenTour -lindenTraffic`. Supply the actual output directory. The native check uses the standard library only.
* Keep the independent cast and screenshot checks. These motion checks do not establish frame rate or visibility.

## What changes

Pine Street 729 at (501.3, −2562.2) turns 29.25°. A 2.5 m tangent window preserves the axle path. A car near the inside of that curve covers a shorter distance at the same road station. The renderer now solves centreline progress against distance actually travelled on the offset path. The speed ceiling uses the measured turn radius of the averaged line plus the signed lane offset. 7.5 m/s² lateral and 3.4 m/s² approach deceleration are tuning choices. Mapped speed limits and signals remain active.

The solver searches at most five times and keeps the best approximation. It only corrects progress near bends and on the first 5 m of eligible same-street continuations. Continuous movement at other street splits, acute corners, dynamically varying lane widths, the hand-authored Main Street guide and uncaptured roads is unproven. The East Pleasant Street test measures one specific through movement where the existing way choice changes from 2508 to 2529. It checks the red and green queue and actual travel through the join.

## Acceptance

Both 36-frame Pine traces keep the previous ending station, yaw, lane margin, forward motion, wheel roll and 9 mm error bounds. `station_error_m` is the larger of centreline registration error and the cumulative difference between wheel distance and the integral of requested speed. Compare each displayed displacement with the **preceding** velocity because the traffic matrix is submitted before advancing that tick. The native and numerical checks add a 0.03 m/s speed-error limit and 0.16 m/s limit on changes in measured speed per 30 Hz frame. Eastman checks both vehicles against the same 0.03 m/s bound including the split.

The independent Pine reference integrates a single two-segment corner analytically and inverts it with bisection. It reads surveyed widths and map points directly. Brook captures record peak actual speed mismatches of 1.463 and 1.875 m/s, and excess projected speed of 4.48 m/s at the Eastman way split. The control pins require these old defects to remain detectable. The real player run is authoritative for the candidate.
