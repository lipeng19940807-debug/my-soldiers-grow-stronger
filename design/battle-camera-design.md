# Battle camera / impact visual reference

Reference image: battle-camera-reference.png. Built-in image generation, 2026-11-08. This is a concept reference, never a screenshot or proof of implemented troop counts.

Prompt:
> Use case: ui-mockup. Create a design reference (not a runtime screenshot) for a landscape mobile Chinese top-down ancient army battle game. Existing visual language: warm tan parchment #dec394, ink outlines, muted blue player troops and rust red enemy troops, tiny hand-painted soldiers on continuous battlefield. Preserve top left compact battle title, top army count HUD, bottom skill/pause/retreat toolbar. Show zoomed close battle detail with readable pale gold crescent sword slash arcs, restrained tiny impact sparks, 3 distinct white/gold outlined damage numbers such as −12.4 floating over struck soldiers. Add compact upper-right parchment camera control bar with −, 2.0×, +, 全景; no new large panels. Show many more small troops receding behind, not gore. Chinese labels minimal and clear. Keep battlefield dominant, no fantasy bloom, no modern neon. Landscape 16:9.

Mapping to implementation:
- Compact upper-right camera: expedition-battle-ui.js and expedition-battle.css; minimum 44px controls, safe-area offsets. Unlike generated text, counts and battle title remain exclusively from real state.
- Zoomed battlefield: field-camera.js and expedition-battle-art.js; shared projection for picking/rendering, clipped viewport, cached existing troop sprites, no background screenshot used as gameplay.
- Pale arcs: field-attack-visuals.js, slash/axe/sword accents, existing ranged projectile identities retained. Decorative reference sparks are not copied as expensive particle systems.
- Damage text: field-damage.js; real settled HP loss, bounded queue and overlapping-label suppression. Rendering selects up to 24 readable events; it does not imply all events are displayed.
- Runtime comparison: qa/battle-camera/detail-667.png, detail-844.png, detail-1280.png.

The generated reference invents illustrative troop totals and skill labels. Those were intentionally not adopted. Existing real army counts, skill names, game mechanics and artwork remain authoritative.
