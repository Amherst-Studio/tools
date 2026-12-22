# Cherry Lane to the three schools

From the repository root, run `.cache/alignment/tools/bin/python -IB scripts/field/linden/roads/audit.py` with Node 22 available. The audit reads cached reference data and the frozen LindenPond assets and writes JSON to stdout. The signed game checks separately verify that road geometry and controls are preserved. `survey.json` records the observed result. The 18 m search margin includes nearby side streets. Line lengths follow directed graph edges and stop positions. They omit lane offsets.

## What is present

* Four approaches are registered at the East Pleasant and Tillson signal (OSM 66764005, game group 19). Four are also registered at the Chestnut all-way stop (66734549). The directional stop 14152563643, Strong Street stop −2 and Wildwood stop −16 have records. This checks installed geometry and rules. Actual signal timing and the completeness of physical traffic orders remain unknown.
* All five nearby Town speed inspection IDs have matching speeds in the player inputs. Marker 130992 is shifted 1.50 m east. The 110 historic post points in this corridor lack individual sign faces, so a post does not establish a regulatory sign.
* Ten of eleven mapped crossing points have white triangles within 4 m. The eleventh (6304679661) has 107 painted faces centered within 4 m in `Places.bytes` at Wildwood. The 42 Town 2009 line records include rail pairs and split lines. They do not represent 42 different crossings. Presence alone cannot establish an exact match to the current painted outline.

## One bounded gap

Regional High School Drive, road 555, OSM 6300399597 (289.4, 974.2). Near this mapped bump the MassGIS 2025 tile 19/156541/193875 shows a pale transverse band with two visible parts. The fitted ends in game metres are (286.043, 974.397) to (290.240, 974.727) and (291.344, 974.936) to (292.780, 975.101). Treat the 0.28 m width as an estimate and the extra digits as reproducible projected coordinates. The ground sample spacing in the cached tile is about 0.22 m. Color, actual thickness and status today remain uncertain. Leave the low-contrast interval unfilled.

No local paint page exists at (1,6) or (2,6). Both parts fit on existing asphalt. All 37 potentially contributing terrain texels agree. Neither local world mesh nor registered campus geometry intersects the proposed band. Future visual paint only would cross x=288 and create two pages. Verify draw order at the seam and preserve all prior packet identities and collision if adopted. No live pack changed.

## Held for stronger evidence

* The bright white west shoulder ladder near x284–287, z958–972 straddles tan walk and grass texels in the game. A paint-only addition there would leave floating edges. Reconcile the surveyed apron before adding that line.
* The northern bump 6300399596 (308.1, 893.2) is partially obscured. Town 2009 crosswalk rails 17319 and 17320 near z890 are too old to infer current stripes through the trees.
* Check sign faces at Town posts 3948 (−20.723, −1378.896) near Sheerman Lane and 10109 (−238.638, 611.009) near Eames Avenue before inferring any additional controls. Post 10236 (109.187, 750.661) at Eames Place is already near speed marker 3222.

Sources are OpenStreetMap contributors (ODbL), Town of Amherst 2009 landbase and speed inspections, and MassGIS 2025 aerial reference. The source fingerprints, tested sign IDs, road IDs, and pixel measurements are recorded in the JSON. No aerial photograph was repackaged.
