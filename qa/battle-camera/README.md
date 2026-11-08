# Battle camera and damage feedback verification

Implementation branch: feature/battle-camera-damage, based on a7093ea.

## Design and implementation
- AI visual reference: design/battle-camera-reference.png (design only, not a runtime screenshot). Built-in image generation, parchment/ink palette, fixed compact upper-right camera controls, restrained gold slash arcs and outlined damage text. Existing troop assets retained. Runtime renders real entities, never the design image.
- Camera: 1–4×; 44px buttons, reset/full view, mouse wheel anchored at cursor, drag to pan, two-finger pan/pinch. Coordinates use CSS pixels and the same projection as rendering. Bounds keep the viewport inside 1600×900. Canvas world clips below the HUD; buttons remain fixed.
- Touch sequences with two fingers or movement >7px cannot issue rally/deploy. Pointer cancel, lost capture, blur, visibility change, rerender and dispose reset captures. Pause permits viewing but no ground command.
- Real damage text is derived after guard/terrain/cover/tree mitigation from positive actual HP depletion, capped at remaining HP for lethal hits. Nearby successive hits on the same target aggregate for 0.25s. Dense fights intentionally show a representative subset, not a fabricated number for every soldier.
- Presentation queue max64; screen draws max24 text labels with bounding-box overlap suppression; independent from 75 attack effect slots. Offscreen troops culled. No combat random numbers or balance changes. Slashes and existing projectile details scale modestly with camera.

## Verified
- Full suite: 451 passed, 0 failed (unit-tests.txt), including 8 camera/damage tests.
- npm run build and git diff --check passed.
- Normal dist app, imported valid frontier encounter fixture through Settings UI: 667×375, 844×390, 1280×720; 500 player and 500 enemy initially active (enemy has reserves). Buttons, reset, zoomed deployment coordinate mapping, drag not deploying, wheel, native CDP touch pinch, and paused camera use passed; no browser runtime errors. Actual mobile devices and TapTap host were not tested.
- Browser QA found enemy intel initially covered camera buttons. Layout moved intel below camera, then all three sizes passed. browser-report.json and battle/detail PNGs record final state.
- Simulation parity versus a7093ea: same HP, positions and summary for 20 seconds on plain, forest, bridge, 500v500. simulation-parity.json.
- Node simulation benchmark: basic500 p95 0.708–0.876ms; 30-type500 p95 2.384–2.402ms. This is CPU simulation only, not device FPS.
- render-benchmark.json is separate desktop headless Chrome canvas stress data, with synthetic dense positions and real hit events. P95 draw-only 5.1–5.5ms across three zoom levels; worst observed synchronous draw 59.8ms, so occasional desktop spikes remain and no sustained FPS claim is made. It is not the runtime screenshot fixture or a mobile/TapTap FPS claim.

## Remaining integration
Cherry-pick into the consolidated candidate, preserve field-tactics hit mitigation and its draw hook using transformed scaleX/scaleY/ox/oy. Rebuild dist and rerun aggregate tests and final browser tests after integration. No upload, release, or self-test-code creation was performed here.
