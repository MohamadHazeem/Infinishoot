# v3r6-fx • Combat and screen clarity

Based on v3-int in the isolated v3r6-fx worktree. All changes are uncommitted. The lead owns weapon wiring, merged review and performance gates.

## Presentation decisions

- **M1**. A live lunge telegraphs in red even on a damage frame, with a 0.32 trough and 0.22 fixed reduced flash. Frozen targets retain their existing treatment. A moving white rail travels down the attack path. The last height band carries an end sight without extending the attack. Danger rings keep a thin line across the hero, with reduced fill over the head. Occluded hero tones use 0.46 white mix and 0.40 dark scaling.
- **MINOR 7–8**. The ring respects boot depth. A narrow front arc can show through a contact. Match the older safety marker by its nested ring geometry and pass order, then suppress the duplicate for a live rig. The fallback still works without a rig. Contact and depth remain hard to judge when several strike zones coincide.
- **Idea 3**. A single instanced draw carries up to 14 large simultaneous blasts, each with one fast core and six boiling lobes. Facets step from white through orange to dark smoke and dissolve. Older sprites cover overload, LOW and calm mode. The scene owns the buffers via Fx.clear. The replicated body burst gives two short warm, body-tinted chips. Remove the extra robot, goo and crystal showers while preserving their separate scars/rings. Retain one particle copy per arena emission. Debris admission is 12 down to 4 under pressure, life 0.38–0.62 s. Phase and nuke beats request one capped post impact, gated by calm/flash settings and a 0.9 s cooldown. Existing global post decisions are untouched.
- **MINOR 1, 6**. At most four raid alerts use distinct cells, hunting priority and distance, with the hero sightline reserved. Otherwise the closest three sound tells win, at most one beyond six metres. XP has stepped size and gentle inward bob based on local hero distance. Pickup positions, attraction and collision are unchanged.
- **Idea 7, MINOR 3–5**. Fast rounds leave tapering strokes. The arm snaps back and a short smear and light accompany the muzzle. Ground aim uses a cursor-ray intersection, with distance scaling, charge, hit feedback and DOM fallback. AUTO normally shows at most four combat numbers. A local enemy ID from the spatial hash permits 250 ms merges on a moving target. A missing sample falls back to 0.35 m proximity. Crit survives merging. Big, recent hits win, overlaps lose, panel rectangles come from the last dock measurement. Player damage, healing, score and messages retain priority. Explicit ALL/MINE remain available.
- **M2, idea 12**. Shop rain appended fixed .px-bit.coin elements to body above gameplay. Remove departing reward effects on screen exit and hide any delayed ones during play. Queue toasts behind the cash panel. Compact HUD folds the objective detail, removes the icon strip, hides a boss-only map including chests within four map pixels of the player and keeps other navigation. The world ring shows cyan dash segments and a gold charge/reload arc. Keep dash/parry text when no world gauge is available. Settings → Gameplay → Full Combat HUD restores the panels. English through the existing localization fallback.
- **MINOR 9 / item 10**. Hide the lazy key-art figure and frame the actual hero in a slow seven-second opening dolly, followed by the existing playable attract demo. Live input can take over immediately. Calm mode holds the opening angle. Rookie's portrait has a tangerine shell, pointed ears, brim and mint earpieces using the equipped swatches. The showcase title now retains the production title world. A test screen overlay used to put it over a staged fight. Captures now include the real cursor.

## Integration for the lead

1. In src/game/weapons/missiles.ts, replace the existing streak submission inside Missiles.render with `streaks.missile(m.lx ?? m.px, m.lz ?? m.pz, rx, rz, this.look('#ffd23f'));`. Keeps the current skin and uses snapshot interpolation if no previous render sample exists. Until wired, the old scoped streak works but can miss that first segment.
2. In src/game/weapons/lightning.ts import ionTrails from ../../render/vfxField and add `ionTrails(this.scene, this.bolts, this.evolved);` at the start of Lightning.render. The ion tail is absent until wired. The bolt and coil are still drawn. Both hooks run in the weapon's own render pass on both peers, including fusion children. No indexing another class's private collection.
3. Import chargeKillFrame from ../../render/combatParticles at the confirmed hit site in src/game/systems/statuses.ts. After the direct bullet damage call, use `if (hit.hp <= 0 && kind.source === 'charge' && b.knockback[i] >= 16) this.vfx.burst(x, BULLET_Y, z, chargeKillFrame);` for a confirmed full shot. This uses charge.ts's current 6 + 10k, including Lance. Prefer an explicit full flag if the gameplay lane changes the formula. Do not trigger on every charge release. Splash-only attribution requires carrying the full-shot flag through the blast.
4. For a replicated ring, import ringCue from src/render/combatParticles. E.g. replace the delayed bossFight.ts warning with `this.vfx.burst(x, 0, z, ringCue(e.radius * 4, 0.7, '#ffcd75', delay, 'danger'));`. Mark hostile rings in bosses3, spice, versus and training as danger, friendly timed drops in specials and companion as countdown, and benign waves as friendly. Preserve the original positive growth multiplier, diameter and life. The binary burst extras round trip is tested. For local previews Fx.ring also accepts a seventh style argument. The legacy six-field wire path still recognizes the old hazard colours and delayed waves until call sites migrate.

## Captures and evaluation

Under `shots/v3r6-fx/`, compare HIGH `before/<scene>-{720,1080}.png` with `after/<scene>-{720,1080}.png`. LOW is in `low/<scene>-{720,1080}.png` via SHOWCASE_LOW=1 with the same showcase command. I inspected the native captures. There is no fresh LOW baseline. The HIGH baseline used the old capture script's hidden cursor and title overlay. The live title is time-based so its expression varies. The final HIGH boss and title pair comes from 09-fit and the final LOW boss and magma pair from 10-low. Previous images are in pre-fit and low-initial. Both report JSON files in each final folder include the replacements.

My estimates below are character readability / effects / HUD, taking the weaker impression across both sizes. The minimum gives the lane score. Title effects reflect live presentation. Independent scoring is pending and the 8+ target remains open.

| Scene | HIGH before | HIGH after | LOW after | Remaining constraint |
| --- | --- | --- | --- | --- |
| meadow-crowd | 6.5 / 5 / 6 | 7 / 7 / 7.5 | 5.5 / 5 / 7 | Close contacts flatten the legs |
| boss-king | 5.5 / 5.5 / 5 | 6.5 / 7 / 7 | 5 / 5.5 / 7 | Rings cross at head height, tree hides part of boss |
| night-neon | 6 / 4.5 / 5.5 | 7 / 7 / 6.5 | 5.5 / 5 / 6.5 | Raid panel and pointer compete with action |
| magma | 5.5 / 5 / 5.5 | 6.5 / 7.5 / 7 | 5.5 / 5.5 / 7 | Crowd at feet, fire shots against hot ground |
| peaks-snow | 6 / 5 / 6 | 6.5 / 6.5 / 7 | 5 / 4.5 / 7 | Pale projectile loses contrast over snow |
| sky-fortress | 6.5 / 5 / 6 | 7 / 7 / 7.5 | 5.5 / 5 / 7 | Pale x-ray patch over lower body |
| weapons-fx | 6.5 / 5 / 5 | 7.5 / 7.5 / 7.5 | 6 / 5.5 / 7 | Tier-one gems still busy, blast lobes regular |
| title | 6 / 5 / 6.5 | 7 / 6.5 / 7.5 | 5.5 / 5 / 7 | Backlit face, large tree trunk at upper right |

**Iterations**. Compare each numbered set to the previous matching view. 01-tells isolates crossing lanes. Weapons was the worst combined case for effects and text. 02-blast removed mass fragments but exposed very round fireballs. 03-weapon added the hot lip, trail taper and ground sight. 04-numbers shrank the sight and merged the hit wall. 05-hud cleared the cash panel and bottom edge. 08-qa exposed extra lavender goo and confirmed three dash segments. Final HIGH removes the duplicate shower. Magma also went through 01, 02, 03, 05, 07 and final. Title went from clipped ears and boots in 06-title to a wider 07-fit, then a gentler dolly. HIGH 1080 exposed a spawn blink. The opening now overrides rig visibility without touching the timer. The boss recheck moved the total outside the crown. LOW recheck reduced ring alpha over the face and raised sniper contrast.

## Regression checklist and risks

- Compare seed 42 at both sizes. A red wind-up must survive a white hit. Check the stationary reduced-flash cue, moving sights at the last height band and crossing rings over the hero's face on both quality presets.
- Check weapons in motion for a hot core, dissolving edge, no second goo cloud, a maximum of four AUTO attack totals and no numbers on panels. The cached dock can lag new panels. Without a wire target ID, close or moving targets can merge differently on clients.
- Check shop → combat and cash-in → toast for orange bits and premature messages. Restore the map with a distant chest or teammate. Retain the action panel on LOW, with parry or without the ring. Check full HUD, zoom, high contrast, boots over ring, dash recharge and both charge levels.
- Check the live title at both resolutions for a warm face, open space above the ears and no suspended barrels or severed trees.
- With XP empty, inspect the top 4% at full width in meadow-crowd, boss-king, night-neon and magma at 1080p and 720p. Reject detached caps, including sliced basalt rims beside the sun.
- Verify the opening helmet, feet and immediate title takeover. In co-op compare hazards and bursts. Hero-relative fades, input sights, gem bob and HUD are local. Enemy death and nuke templates depend on current numeric fields. Recheck those matches if producers change.
- LOW retains DOM aim, textured ring and sprite blasts. Blast and cursor resources are lazy, pooled and disposed via clearWorld → Fx.clear. Ballistic muzzle geometry replaces the shared family geometry. The lead's merged gate must measure GPU p95 and frame costs including first use. Screenshot time does not measure performance.
- Verified 48 image dimensions, successful reports and zero page errors. All seven combat captures matched baseline ticks, firing, enemies, bullets and kills on both presets at both sizes. No benchmark or multiplayer run by this lane.

## Files

- Shared edits in src/game/game.ts (arena particles and damage binding), src/game/systems/render.ts (rig flags, cursor, boss bounds, gauge, HUD and impact hooks), src/game/settings.ts (classicHud defaults), src/dev/testLinks.ts (production title showcase).
- src/game/enemies.ts, fx.ts, heroModel.ts, pickups.ts, soundLaneView.ts, streaks.ts and systems/attract.ts.
- src/render/blastVolume.ts, combatParticles.ts, groundAim.ts, lod.ts, noiseGovernor.ts, rigOverlay.ts, vfxField.ts and vfxImpacts.ts.
- src/ui/damageNumbers.ts, hud.ts, hudLayout.ts, keyArt.ts, portraitArt.ts, screens.ts, settingsScreen.ts and v3Theme.ts.
- scripts/agents/showcase.mjs, tests/v3r6-fx.test.ts and this note. No weapon, gameplay tuning, lighting, post, audio, catalog or package edits.

## Check status

Typecheck, npm test -- v3r6-fx and git diff --check passed. The final background sequence runs typecheck, TEST_JOBS=2 npm test and npm run smoke once each in order. The full suite was still underway at the owner's three-minute handoff cutoff. Smoke is queued even if unit tests fail. The job writes exit codes in shots/v3r6-fx/checks.status and copies the completed summary to shots/v3r6-fx/checks.done after smoke. See types.log, focused.log, unit.log and smoke.log alongside it. Full tests and smoke are unverified until that marker shows zero for each. Do not treat this as a green merged gate.
