# Harvard Avenue and North Whitney Street

## Replaying fixed views

Use the repository root. The control frames belong to Amherst Strong. Preserve those directories and choose fresh names for subsequent captures.

```sh
node scripts/field/whitney/compare.mjs --inspect --baseline --extra
bash scripts/field/whitney/run.sh "$APP" whitney-trial-views views
bash scripts/field/whitney/run.sh "$APP" whitney-trial-extra extra
node scripts/field/whitney/compare.mjs --inspect output/whitney-trial-views output/whitney-trial-extra
node scripts/field/whitney/compare.mjs output/whitney-trial-pairs output/whitney-trial-views output/whitney-trial-extra
```

Set `APP` to a signed Mac player path. Supplying only the main folder checks 12 views and skips both departing drivers, the blade, and both walk ends. Include the additional five for full comparison. The last command also checks that the two full-resolution panels in each exported PNG have the source RGBA bytes. The script records which app supplied each image using its Mono path and checks the native Metal 1920 × 1080 log. Signature verification belongs to `run.sh`. The separate lot study is excluded.

## Review the evidence

| Views | What to look for |
|---|---|
| harvard-eastbound, harvard-westbound | Maintain a single clear oncoming obligation from 1.32 m. Watch each bar relative to its pole and shoulder. |
| harvard-leave-east, harvard-leave-west | Strong shows a red face and white bar across each departing lane. Neither should remain facing the camera. |
| harvard-west-sign, harvard-east-sign | At 1.648 m the red octagon, letters, post contact and setback should be legible and consistent. |
| whitney-northbound, whitney-southbound | No new through-traffic stop. Review the width, curvature, foliage, and disappearing generic paint. |
| whitney-walk-north, whitney-walk-south, whitney-street-name | Strong places the name blade in the asphalt across the northern walking line. Check both sightlines and the replacement verge location. |
| whitney-curve, whitney-north-lip, whitney-south-lip | The survey ties the western crossing to two curved bituminous walk ends. Check gaps, turf encroachment, overlapping surfaces and edge cuts. |
| whitney-houses, whitney-oblique | Compare house contact, trees and the western junction. Canopy hides most of the east leg in the oblique view. |
| whitney-plan | Strong shows both stop bars spanning both lanes, with no marked western crossing. Verify the corrected lane-specific bars and the two connected rails. |

The screen-space checks use projected lane centers and the fitted western crossing. The 2009 rail alignments and the 2025 paint observations inform the model. Nine rungs and the precise sign locations are reconstruction decisions. See [REGISTER.md](REGISTER.md) for discrepancies between sources.

Sixteen fixed background windows must each give the unique lowest RGB error at zero displacement within four pixels. The plan uses twenty Harvard lane samples, five longitudinal crossing samples, eight rail sections and separate through-street paint checks. The red-sign check looks for large high-contrast red faces with pale central lettering. Inspect the actual words and pole contact separately. Matched stills cannot establish legal status, gameplay behavior, motion or performance.

## Keeping the cameras fixed during the house replacements

The reference windows were selected on Strong before viewing the new build. Projecting the three prior building boxes (21387, 21388, 21398) and the [two survey outlines](entry/footprints.json) into each camera, with 0.70 m added on each side and a vertical range from −0.80 to 8.80 m above grade, identified seven windows on changing structures. Four additional windows intersected the estimated utility poles or spans. No cameras moved.

| Reference windows | Stable replacement |
|---|---|
| whitney-northbound, whitney-southbound, harvard-west-sign | Neighbouring roofs, trees or siding beyond the two corner properties |
| whitney-walk-north, whitney-walk-south | The next house along North Whitney and the opposite tree canopy |
| whitney-houses, harvard-leave-east | Distant trees and buildings through the gap between the Harvard properties |
| harvard-eastbound, harvard-westbound, whitney-street-name, whitney-oblique | House or tree details away from the new wires and poles |

The other five windows remain as originally defined. Every active window uses three-pixel sampling, a ±4 px search, a unique best match at zero and mean absolute RGB error below 8. The script also re-evaluates all eleven former windows. `formerWindowMAE` shows their mean absolute RGB error at zero displacement. Each `formerWindow` object in the full report includes the best offset. A change in those figures may indicate new architecture or wires, so review it alongside the matched frames.

The separate [home views](homes.csv) add two lane-height angles, two street elevations, four pedestrian-height entries and two high obliques. Check the west stairs and side return on 10089, the porch and narrow connector on 10114, and the roof joins from above. The measured geometry and architectural assumptions are described in [entry evidence](entry/ENTRY-EVIDENCE.md). These ten views supplement the registration sample and do not contribute to its count.
