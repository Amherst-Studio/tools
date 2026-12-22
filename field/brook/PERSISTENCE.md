# Puffer’s Pond records

## Checked December 15, 2026

Run `python3 -IB scripts/field/brook/check-prefs.py` from the project root. This reads the four app bundles and frozen C# sources. It does not inspect the Mac preferences directory, run Unity, or launch a player.

| Mac app | Snapshot | Assembly-CSharp.dll SHA-256 prefix |
| --- | --- | --- |
| Amherst Linden | linden-native-01 | 7987bf7339f0 |
| Amherst LindenPond | linden-pond-01 | bbaf2ea3dd00 |
| Amherst LindenBrook | linden-brook-01 | 469aa6cfba05 |
| Amherst LindenBrookside | linden-brook-02 | 9def07053b5c |

Every built Info.plist identifies `local.amherst.homecoming`. [Unity 6000.7 PlayerPrefs](https://docs.unity.com/en-us/engine/6000.7/script-reference/unityengine/playerprefs) uses the standalone bundle identifier on macOS. The visible app names differ. A sequential restart in the same Mac account should retain records across these builds.

The script resolved `GetInt`, `SetInt` and `Save` calls at the compiled references to `amherst.puffers.skips.v1`. The test flag bypasses reading and writing that record. The integer stores South in bits 0–2 and North in bits 4–6. The source masks reads with `0x77` and updates the corresponding maximum only after a completed throw. An improvement triggers [PlayerPrefs.Save](https://docs.unity.com/en-us/engine/6000.7/script-reference/unityengine/playerprefs/save) immediately. All 4,096 byte, shore and score combinations passed an independent arithmetic check. The journey and appearance records have their own keys. Resuming in the parked car is intentional in Homecoming.Save.

The native test tour proves in-session retention only. Cross-process disk persistence remains unverified. Leaving sand before the result cancels the attempt. Concurrent players present a separate risk. With both journals initially at zero, A can save South 5 and B can subsequently save North 7 against its stale cached pair, replacing 0x05 with 0x70 instead of 0x75. This is a source-level lost-update scenario. Actual concurrent writes were not exercised.

## Small future native acceptance check

Use only a disposable macOS test environment isolated from the player's account, with a fresh test profile, no mounted user homes, and both original application bundles. No access to the real user's saves is required. Keep the existing bundle identifier and keys. Do not inspect, copy, clear or edit preference files. Do not use `-amherstTest`, which suppresses the relevant path. The normal game will write synthetic progress only in the disposable environment. Stop if that isolation is unavailable.

1. Start LindenPond. Open J and confirm 0/0. Use M → Puffer’s Pond → GO THERE, F, and walk north on the path. Press U on sand and U in the target. Wait for the result. Confirm South S ≥ 5 and North 0 in J. Quit fully.
2. Start LindenBrookside and open J before traveling. Require S/0. Use M and search for North Beach. Go there, exit, walk to the sand and earn North N ≥ 5. Wait for the result, then tap U twice quickly for a miss. Require S/N after the miss, both beaches complete, and no postcard credit. Quit fully.
3. Restart LindenBrookside. Require S/N in J and both beaches complete. Quit fully. Start LindenPond and require the same S/N values. The older version has different journal wording. Keep only journal screenshots from the disposable profile as evidence.

The current build needs no save key migration. For ordinary play run one build at a time.
