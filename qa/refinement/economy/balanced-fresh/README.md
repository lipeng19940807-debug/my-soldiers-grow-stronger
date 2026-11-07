# Final candidate model evidence

Selected one-pass evidence: `replay.mjs` → `route-results.json`.

Run `node /tmp/soldier-new-balance-fresh-20261107/replay.mjs` against the preserved model directory. The script starts with fresh(), does not load a saved profile, and writes evidence only under this /tmp directory. It performs actual paid research, level/skill upgrades and camp recruitment, and real60Hz journeys/battles. All19 repeat wins belong to this one uninterrupted run.

Read `final-summary.json` for stage-by-stage costs, repetitions, units, casualties, remaining risk and the separated recovery/probe coverage. `model-equivalence.json` proves expedition.js,field-battle.js andfield-healing.js exactly match committed c519c0c at verification time.

Selected policy reaches tier6 after4 post-tier5 tier3 repeats and uses leftover earned cash for camp reinforcements. It reaches tier8 with19 total repeats,183,029 gold spent,730 soldiers,39,631 gold and19,027 food remaining. Tier7's earlier-push army still loses52.5%; this is explicitly not hidden by the better mature-reference probes.

Other evidence:
- `verify-tier6-seeds.mjs` / `tier6-seeds.json`: five isolated seed variants of the actually funded new tier6 army, all wins with40.1–54.4% losses.
- `recovery/recovery.mjs` / `recovery/route-results.json`: separate actual loss→18-person relief→paid400 army→tier3 recovery win; not spliced into the successful route.
- `tier7-spend/`: disclosed optional spending branches. None is silently inserted into the selected final run.
- `/tmp/soldier-balance-candidates-20261107/recommendation.json`: exact parameters, compatibility checks and multi-seed mature-reference findings.

This is one deterministic model feasibility run, not a complete product, browser/mobile, human playtest or global-minimum-grind proof. It uses default seed7319, known map locations, three fixed covers and ideal skill timing. Engine time is not player completion time.

The committed evidence includes the frozen model copy. If /tmp evidence has been cleared, first create /tmp/soldier-new-balance-fresh-20261107 and its recovery subdirectory, copy this model directory there without overwriting other work, then run this committed replay.mjs. It writes the stage outputs needed by verify-tier6-seeds.mjs and the separate recovery script. Do not change recorded results in place when comparing a later candidate.
