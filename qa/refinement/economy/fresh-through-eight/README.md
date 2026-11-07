# Natural long-line model audit

Run: `node /tmp/soldier-longline-85d8625-20261107/successful-route/replay.mjs`

This standalone script begins with `normalizeProfile(fresh())` and does not load a saved profile. It replays the successful route through frontier tiers1–8 using actual resource transactions, real camp returns,60Hz overworld movement and60Hz battles. No game source is edited. Run against the recorded source revision or check the recorded source hashes.

Read `summary.json` for per-tier repeats, real gold/food spending, unit levels, battle losses and scope. `route-results.json` contains the complete transaction/battle log and resource ledger. `state-tier*.json` are outputs for evidence only, never inputs to this replay.

The first large progression gap in this tested strategy is tier5→6:9 extra low-tier wins and70,677 gold spent on strengthening/replenishment. Simply bringing800 level34 club-heavy soldiers failed; a smaller advanced composition also failed. The successful uninterrupted replay develops450 level40 clubs,300 level34 flying swords and150 level30 medics for tier6, then continues to tier8. All levels were purchased from level1 for newly unlocked unit types.

The route includes21 total repeat wins,39 total battles and224,108 gold spent. Final state has955 soldiers,43,352 gold and25,317 food. Its1,622.75 seconds is ideal engine time, not a human completion estimate.

Only a deterministic model-feasibility route has passed. This is not full game acceptance, not an optimal-repeat proof, and not an assurance of indefinite idle sustainability. It assumes default seed7319, map foreknowledge, three fixed covers and skills pressed whenever available, with no human UI/thinking/rendering time.
