# Core journey follow-up, 2026-11-07 UTC

Baseline: runtime c519c0c / 0.5.2-test.1 / TapTap self-test 448424. This follow-up is 0.5.3-test.1, not a claim of a multi-region finished product.

## Prioritized audit and changes

- Recovery: a failed pre-battle save followed by retry could persist pendingEncounter but render a locked world instead of deployment. Retry now resumes that encounter. Save callback exceptions also become a visible paused failure rather than escaping the loop.
- Recovery: removed the failure overlay's direct settings navigation because it discarded the unsaved candidate. The overlay retains that candidate, offers retry and export, and explicitly tells the player to export before refreshing into settings. No claim that a browser download itself ensures the user retained it. Refresh still discards in-memory changes if the player ignores this warning.
- First journey: after first supply and before any fort, a small army receives optional return-to-camp training guidance; an all-level-1 army then receives upgrade guidance. These are state-derived suggestions, not mandatory persistent achievement flags or free rewards. The existing AI-reference briefing now explains research after materials and battle skills.
- Research: confirmation uses the same expedition effect text as the detail panel, retaining legacy-mode wording only in legacy mode.
- Region closure: eight frontier victories show a clear region-complete state and replay choices, not a fictitious ninth tier. Existing saves with more than eight wins remain accepted and their value is preserved. Actual remaining content is stated rather than promised.
- Audio: procedural low-volume UI/action/battle-boundary cues, real pointer gesture unlock, mute in independent storage, hidden-page silence and bounded voices. No combat-hit loop, audio assets, music, microphone access, or network calls. Actual phone speaker quality is untested.
- Small landscape: army controls are 44px or taller and explanation text at least 11px in the targeted layout. Details scroll instead of squeezing controls. This implements the existing army AI reference without inventing a new page.

## Evidence

- Actual Chrome source QA: failed encounter save -> retry -> deployment; failed supply -> retry -> exactly +15 gold/+30 food, one event; failed retreat settlement -> retry -> saved result, 24 survivors, no loot. These checks are separate from the pure tests.
- 667x375 Chrome: all six detail buttons measured >=44px. Clicking the lower upgrade control scrolls it into view and changes level 1->2, gold 130->95. Screenshot journey-army-667.jpg. The roster remains separately scrollable.
- 667x375 briefing: text and both exit/action buttons fit. Screenshot journey-briefing-667.jpg.
- Completed-region dialog: no next-stage action; replay remains available. Screenshot journey-region-complete.jpg uses a prepared complete-state fixture, not a natural clear.
- Main source entry settings: mute toggled off, reload, off state remained; restored on. Browser console had no error/warning from this check. This proves settings behavior, not a listening assessment.
- 254/254 Node tests pass, including 21 injected audio contracts. Build and diff checks pass. Raw log: journey-tests.log.
- Source browser testing is distinct from final ZIP/browser-host testing. Earlier direct dist navigation was blocked and was not bypassed.

## Unfinished scope

One explorable region remains: three forts, four event sites, three roaming patrols and eight frontier tiers. There is no second explorable region or complete multi-region campaign. Eighty playable growth nodes and finite-army training/levels/skills are implemented; later planned growth, equipment and affixes are not shipped. User had explicitly deferred equipment/affixes until post-launch updates. Older imported soldier types 3-13 still have legacy portraits. Actual phone performance, touch feel, speaker quality and TapTap real-account cloud upload/download/cross-device restore remain unverified. Prior natural eight-tier and level-80 simulations have idealized decision/seed limitations; this follow-up does not convert them into player playtests.

## Existing five-round evidence

The original five rounds and balance continuation remain in README.md, the design directory and economy/balanced-fresh plus economy/balanced-to80. This is an additional journey fix pass, not a fabricated restart of five rounds.
