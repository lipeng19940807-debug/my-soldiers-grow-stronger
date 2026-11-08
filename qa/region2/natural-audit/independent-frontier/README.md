# Independent-cap replay of the original eight-tier route

Current-source evidence: 2026-11-08T00:36:12.880Z through 2026-11-08T00:36:26.542Z.
Source: /Users/lipeng1/Documents/Codex/2026-11-08/soldiers-region2/source, codex/world-region2-design, commit 8fd4413d5e629bc5fa373a4d91e8778014ef36ab.
Snapshot source files match the commit. All outputs and copied source live in this directory; no repository source or original script was edited.

Result: fresh seed7319 reached tier8 without a loss:37 battle wins,19 repeat wins. Final balance:39,631 gold,19,027 food,730 soldiers,5,016 materials,1,907 spirit. Gold spent:183,029.

All37 battle openings asserted independent playerCap500/enemyCap500; enemies never scaled to player headcount. The74-vs-80 repeat opened74-vs-80 with zero reserves. Tier6 opened500-vs-500 with274/300 reserves; tier7 opened500-vs-500 with403/500 reserves; tier8 opened500-vs-500 with452/500 reserves.

The original selected replay itself used initialCap:500, not min(500,playerTroops). The new result is a rerun on current source, not reused historic evidence. Each battle result, casualty count, army state, balance and ledger matches the selected old replay. No invalidation was found in this one route; this does not establish validity of the old UI shared-headcount cap.

Evidence:
- provenance.json: copied-source SHA256, script origin/hash, precise allowed adaptations.
- replay.mjs: runnable current-source adaptation; node replay.mjs regenerates this run.
- route-results.json and console.txt: new transactions and battles with opening deployment.
- summary.json: compact result, milestones, old-result comparison and limitations.
- model/: untouched copied current source.

Limits: one default seed; engine-only fixed60Hz, map foreknowledge and ideal skill timing. Original paid research/upgrade/recruitment policy retained. All travel uses pathing and all recruitment returns to camp. No injected money, troops, position or victories; no saved-state loading, strategy optimization, or publication. No browser/mobile, performance, human timing, level80 continuation, northern-region or later-source validation.

Risk remains: tier3 lost81.3%, tier6 lost54.4%, tier7 lost52.5%. A successful deterministic route is not a broad balance endorsement.
