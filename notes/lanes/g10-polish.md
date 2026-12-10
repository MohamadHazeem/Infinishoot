# Gate 10 accessibility, localisation and crash testing

## What players get

- Settings → Controls now offers two optional keyboard bindings each for primary and secondary fire. The same bindings work in the title demo, play on the host and play on a client. Secondary fire uses the existing Hold/Toggle setting. The action prompt shows the assigned key. Reassigning a key clears the old assignment. Old profiles keep their bindings, and malformed pairs recover their action defaults through the existing storage wrapper.
- The three colour-vision presets affect the composed game canvas and the entire HUD, including text, screenshots of the game window, telegraphs and menu graphics. They also enable the existing hostile-projectile and enemy-family cues. Neutral greys stay neutral. Choosing Off clears the root filter. Unknown saved presets restore Off. The setting is local to each display.
- Captions include Pumpking, seasonal and competitive announcers, ally hurt/dash lines and the Architect’s ending. The shipped voice manifest contains 194 recordings. The regression test resolves every one to a catalogued transcript. The dialogue channel can display subtitles before the audio pack unlocks or when its bus is silent. Long subtitles wrap, and speaker spacing follows the writing direction.
- English, Arabic, Spanish, French, Brazilian Portuguese, German and Turkish each declare all **6,492 keys**. The five later locales previously lacked 889 keys each and inherited additional English entries from feature modules. They now ship their own strings in their existing lazy chunks. The strict test checks exact keys, nonempty text, slot identities and repetitions, and shared English spellings against reviewed names, keycaps, technical terms and native cognates. Dynamic variables, numeric quantities and line breaks have additional coverage in the language tests.
- The translation work used local machine drafts, existing translations, a shared game glossary and manual edits. The mastery collection-loss warning, combat timing, Ascension rules, community voting and new transcripts received specific review. A native-speaker playthrough of every string remains outstanding.

## Input coverage audit

The keyboard bindings screen exposes 22 actions. Players can bind movement in four directions, primary and secondary fire, dash, special, parry, ultimate, rewind, team move, cash-in and selection, interact, trade, ping, push-to-talk, save clip, pause, auto-fire and card reroll. The final two gaps in the regular keyboard weapon bindings were the mouse fire buttons. Defaults continue to support mouse aim and fire, right-stick aim/fire, triggers, touch and one-stick play. Keyboard overrides use the ordinary authoritative fire/charge input fields. The bot, saves and network protocol require no conversion.

The remapping scope is regular keyboard gameplay. Menu arrows, confirmation/back, emergency Escape, spectator controls, commander commands, editor/photo tools and the split-view shortcut still have context-specific shortcuts. Mouse buttons and the standard gamepad layout are fixed. The touch editor supports button placement. Full custom controller mapping and remapping every modal shortcut remain open.

## Crash and gameplay evidence

| Check | Result |
| --- | --- |
| TypeScript and production bundle | `npm run typecheck` and `npx vite build` passed. |
| Unit suite | `npm test` passed 165 files. The spectator interpolation test passed its isolated retry. The final catalog, i18n and lane tests were also run together. |
| Whole-game smoke | `npm run smoke` passed, including its invincible and mortal bot paths. |
| jsdom fuzz | The first 1,000 cases found two crashes opening the touch layout editor, at seeds 31072 and 31581. The jsdom bootstrap skipped the production editor registration. Registering that editor fixed both. Repeating seeds 31000–31999 finished in 954 seconds with **0/1,000 errors**. [Report](../../shots/fuzz/g10-polish-jsdom-final.json) |
| Chromium fuzz | Seeds 41000–41299 completed with **0/300 errors**. The managed headless run used the repository’s per-case runner, timeout and error filter. [Report](../../shots/fuzz/g10-polish-browser.json) |
| Offline co-op | Two local WebRTC peers completed the stock scenarios on the managed headless browser. The first attempt missed carry-position and ping-portrait timing. The repeat passed all checks with 1,911 snapshots, 1,903 bytes on average and a 12,537-byte maximum. [Report](../../shots/g10-polish-coop.json) |
| 30-minute soak | **Zero runtime errors.** The run reached stage 12 and restarted once. There were 57 samples, with the last completed sample at 29m28s. After warm-up, the first/last sampled average frames took 17.71/17.85 ms and simulated updates took 0.22/0.25 ms. The leak detector flagged DOM nodes (5,335→6,672), listeners (569→626), geometries (293→365) and the Echo movement tape (0→512 numbers). The tape has a hard cap of 128 four-number samples. The other three growth flags remain unresolved. [Report](../../shots/g10-polish-soak.json) |
| Gate 2 skilled bot | Two 40-seed Normal runs, Rookie, seeds 1–40, no pet or season. Before and after each cleared **23/40 loops (57.5%)**. Stage clears were 97.5%, 95%, 92.5% and 57.5%, median stage 4 and mean simulated time 1,022.2 s. Seed 25 was incomplete at a portal both times. All per-seed gameplay results were identical, apart from the measured CPU timings. The 40–60% loop target holds. [Before](../../shots/g10-polish-skill-before.json) · [After](../../shots/g10-polish-skill-after.json) |

macOS denied standalone Chromium’s Mach bootstrap for the browser fuzz, soak, co-op and real benchmark CLIs. Their browser measurements used managed headless Playwright on loopback with the repository drivers. The fuzz route blocked external hosts, and co-op used offline signalling. No service was deployed.

## Visual evidence

Each row below has four before/after pairs. Substitute `en` and `ar` for the language and `720` and `1080` for the height. Widths are 1280 and 1920 respectively. The before images use the default palette. The matched after images use the indicated preset. Each capture waits six seconds. The after captures assert that the requested root filter is active. Both complete image sets were inspected.

| Scene | Test link, append the language and after-only vision parameter | Paired files |
| --- | --- | --- |
| Daylit meadow | `?test&god&seed=42&stage=1&biome=meadow` · `&vision=protanopia` | `shots/g10-polish-{before,after}-meadow-{en,ar}-{720,1080}.png` |
| Meadow at night | `?test&god&seed=42&stage=1&night` · `&vision=deuteranopia` | `shots/g10-polish-{before,after}-night-{en,ar}-{720,1080}.png` |
| Boss fight | `?test&god&seed=42&stage=4&bossnow&nointro` · `&vision=tritanopia` | `shots/g10-polish-{before,after}-boss-{en,ar}-{720,1080}.png` |

The hardcore collection warning provided a seven-language 1280×720 check of the loss condition, wrapping, two separately actionable choices and Arabic RTL layout. Both actions and the full warning fit on screen in each capture. Open `?test&screen=mastery&mastery=warning&seed=42&lang=<locale>`. [English](../../shots/g10-polish-lang-en.png) · [العربية](../../shots/g10-polish-lang-ar.png) · [Español](../../shots/g10-polish-lang-es.png) · [Français](../../shots/g10-polish-lang-fr.png) · [Português](../../shots/g10-polish-lang-pt-BR.png) · [Deutsch](../../shots/g10-polish-lang-de.png) · [Türkçe](../../shots/g10-polish-lang-tr.png)

## Frame times and release gates

On the Apple M5 Pro Metal renderer, the matched 1280×720 high-quality heavy scene measured **16.7 ms median / 16.8 ms p95** before and after. Each five-second capture recorded 300 intervals. The end censuses were 290 enemies / 497 projectiles before and 285 / 503 after. With the protan preset enabled, the same scene measured 16.7 / 16.7 ms over 301 intervals with 255 enemies and 506 projectiles. [Matched results and diagnostic profile](../../shots/g10-polish-bench-diagnostics.json)

The full hardware run covered all 60 standard configurations, two renderer stress cases and four cold loads. On the first pass, the budget checker flagged the 720p low-quality four-player scene at 4× CPU throttling and the 1080p WebGPU lighting stress scene. Both were repeated. WebGL2 and WebGPU lighting both reached 60.0 fps. All four cold loads passed. Broadband title/fight readiness was 1.09/1.24 s and slow 4G was 9.25/9.65 s. [First matrix](../../shots/g10-polish-bench-first.json) · [Retry rows](../../shots/g10-polish-bench-retry.json)

**The real performance gate remains red on one of 62 scenes.** For 720p low, four players and 4× CPU throttling, the simulation p95 was 14.8 ms on the first pass and 19.7 ms on retry, against a 12 ms budget. Main callback p95 on retry was 32.2 ms against 28 ms. A control build serving the unchanged HEAD sources on the same machine also exceeded the simulation budget at 14.5 ms. The profile included simulation, movement, Three.js matrix updates, buffer uploads and draw submission. The 61 passing cases include every normal-speed case and both rendering backends. The stock checker reproduced this result with `npm run bench:real -- --check --from-report shots/g10-polish-bench-final.json`. [Final matrix](../../shots/g10-polish-bench-final.json)

The invincible balance driver finished both stages for all four kits with zero exceptions. The saved fixture rejected Buster stage-one ranks (11 against 7) and Scatter stage-two kills (13,816 against 11,029). Running the identical driver against unchanged HEAD returned exactly the same results and the same two failures. The skilled-bot clear rate above is the difficulty measurement. [Balance driver results](../../shots/g10-polish-balance.json)

## Files touched

- Seven shared language catalogs in `src/i18n/{en,ar,es,fr,pt-BR,de,tr}.ts`. English and Arabic gained nineteen entries. Each of the other five removed its English feature spreads and contains the translated values.
- Input and prompts in `src/core/{input,keybinds}.ts`, `src/ui/prompts.ts`, `src/game/{chargeMode,titlePlay}.ts`, shared `src/game/game.ts` and `src/game/systems/netClient.ts`. The shared simulation and client edits add the keyboard fire check to the existing expression.
- Display settings in shared `src/game/settings.ts`, `src/render/colorblind.ts` and `src/game/systems/render.ts`.
- Audio and subtitle presentation in `src/audio/{announcer,captions,sfx,voiceText,voices}.ts`, `src/game/systems/{pvp2,race,sound}.ts`, `src/game/architect/ui.ts` and `src/ui/audioA11y.ts`.
- Crash harness and tests in `scripts/fuzz/jsdomRun.ts` and `tests/g10polish.test.ts`. The pre-existing launcher change to `.lane-brief.md` belongs to the lead.

## Review fixes

Controls and ending subtitles reuse the existing localized Clear, weapon, Hold, Toggle and Announcer labels. For Spanish, French, Brazilian Portuguese, German and Turkish, the credits key `text.icons_game_icons_net_by_lorc_delapouite_amp_cont_801479` must retain one `&amp;` and two `&middot;` entities, as in English and the revised Arabic credits.

- The guest now evaluates secondary fire once per step and shares that result between Ronin prediction and the input packet. A regression drives the real client update through two key presses and checks all four transmitted states. The playable title filters menu keys in both binding slots. Controls provides a keyboard- and gamepad-navigable Clear action for each occupied fire slot and returns focus to the cleared slot. The title and controller legends show the secondary action and its current Hold/Toggle mode.
- Recorded dialogue and competitive announcements use the shared voice channel even when only their subtitles can play. A loading pack can display the transcript on an unlocked audio bus. Captions stay visible for at least the recording duration and a reading time based on the localized line. Hydra and Pumpking have localized speaker labels. Architect narration uses the caption switch and a separate, labeled subtitle. Routine dash and remote hurt yelps stay off the strip. Opening, intermediate and final rounds use “Round one... Fight!”, “Ready... Go!” and “Final round!” respectively.
- Checks now identify the locale and key for HTML entity spelling/counts, repeated words and multiword phrases, translator notes, known untranslated gameplay phrases and excessive expansion on compact controls. The repetition check handles Unicode letters and locale-specific casing. English chants and grammatical repetitions such as French reflexive pronouns have explicit allowances.

### Colour measurements

The display now redistributes the lost primary-channel signal in linear sRGB. The measurements below compare the previous preset to the revised preset. Each displayed swatch was simulated at full deficiency, clipped to gamut and converted to D65 CIELAB. ΔE76 is the Euclidean distance between two such swatches. The regression covers all six pairs in both the item palette and the card-label palette. [Deficiency simulation model](https://doi.org/10.1109/TVCG.2009.113)

| Swatches, previous → revised ΔE76 | Protanopia | Deuteranopia | Tritanopia |
| --- | ---: | ---: | ---: |
| Common / uncommon | 69.4 → 73.1 | 57.1 → 66.8 | 29.7 → 64.8 |
| Common / rare | 20.9 → 36.1 | 30.6 → 41.2 | 24.2 → 63.1 |
| Common / legendary | 44.0 → 51.5 | 50.9 → 48.6 | 22.7 → 39.4 |
| Uncommon / rare | 87.8 → 108.2 | 80.2 → 105.9 | 12.0 → 127.7 |
| Uncommon / legendary | 37.0 → 37.4 | 42.3 → 41.0 | 51.5 → 39.3 |
| Rare / legendary | 64.8 → 87.0 | 81.4 → 89.0 | 46.6 → 97.0 |
| Closest pair in the card-label palette | 22.0 → 37.5 | 40.3 → 41.1 | 8.3 → 43.9 |
| Sniper lane / plum magma | 24.1 → 72.1 | 36.8 → 71.8 | 55.1 → 95.8 |

Item colours are `#94b0c2`, `#38b764`, `#41a6f6` and `#ffcd75`. Card labels use slate, green, blue and orange. The telegraph row compares the material colours `#ff2d4a` and `#ffffff` against `#5d275d`, before blending with the terrain. In play the accessible lane also has a black edge, and wide charge lanes retain a translucent centre.

### Verification

- TypeScript, the production Vite build and the whole-game smoke test passed. The full unit run passed 164 of 165 files. All input, prompt, caption and palette regressions executed successfully. Only the catalog assertions in `g10polish.test.ts` remained red during the concurrent translation pass. A targeted rerun reports the locale, key and offending value together.
- The stock `npm run coop -- --offline` launcher hit macOS Mach bootstrap permission error 1100 before Chromium opened. The same scenario driver ran with managed headless Chromium, offline signalling and two real WebRTC peers. The first run reported different stage-two objective layouts. The repeat passed all checks with 1,918 snapshots, averaging 1,773 bytes and peaking at 14,140 bytes.
- Captured title, HUD, level-up, shop and Controls at 1280×720 for all seven locales, using the catalogs available during review. Files are `shots/g10-review-<locale>-<scene>-720.png`. The Controls capture focuses Clear for a rebound secondary weapon. The mastery warning paragraph now ends 24 CSS pixels above the first button in all seven locales. [Arabic Controls](../../shots/g10-review-ar-controls-720.png) · [German level-up](../../shots/g10-review-de-levelup-720.png) · [Turkish shop](../../shots/g10-review-tr-shop-720.png)
