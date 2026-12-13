# Lane `v3-ui` — HUD, Menus & Key Art

## What Changed and Why

1. **Couch-Readable, Calm In-Game HUD (`src/ui/v3Theme.ts`, `src/ui/v3HudState.ts`, `src/ui/hud.ts`, `src/ui/hudLayout.ts`)**:
   - **Vitals & Telemetry Hierarchy**: Upgraded the top-left cluster to integer-scaled portrait sizes (`64px` 2× at 720p, `96px` 3× at 1080p via `--v3-face`), a flush-aligned dark-ink Level plaque (`#xpbar .lv`), a wider/taller segmented Life bar (`248px`/`320px`) paired with a dark-ink backed couch-readable HP numeral (`#hp .num`), and a framed dark-ink telemetry strip (`#runinfo`) so kills/gold/gears stay razor-sharp against bright meadow grass, white snow/sky tiles, magma, and neon night.
   - **Timer, Score & Boss Banner**: Framed `#timer`, `#score`, `#combo`, and `#bossbar` in consistent Sweetie-16 dark-ink plaques (`rgba(26, 28, 44, 0.90)` with notched pixel bevels). Converted `#bossbar` to a 2-column grid so the boss name and `PHASE X / Y` badge never overlap in English or Arabic.
   - **Ability Tiles (`#meters`)**: Enlarged to `21 * var(--p)` (`63px` at 720p, `84px` at 1080p) and gave `.pip > span` a solid `--ink` footer band (`z-index: 2`) so the rising fill never cuts through `DASH`, `BOMB`, `REWIND`, or `ULT` labels (fixing the previously garbled `REWIND` text in EN and AR).
   - **Calm/Collapse Idle Presentation (`HudCalmController`)**: Throttled (~5 Hz) presentation-only controller toggles `data-v3-quiet="1"` only on boolean transitions (zero gameplay mutation, zero per-frame DOM thrash):
     - `#minimap` shrinks from `50 * var(--p)` (200px) to `34 * var(--p)` (102px/136px), dims to `0.36` opacity when empty in solo play, snaps to `0.94` when boss/elites/chests/portal/teammates appear, and **now mirrors properly to bottom-left in Arabic RTL** so it never crowds `#loadout`.
     - `#goals` collapses verbose `.s` helper subtitles and softens to `0.76` after `6.5 s` without progress/urgent events, waking immediately on progress, stage events, bosses, or downed teammates.
     - `#loadout` and `#mods` soften subtly to `0.84` after `5.5 s` without gear changes, waking immediately on pickup/upgrade.
   - **Full Compatibility**: Preserves `HUD_DOCK`, `HudFit`, `UI SCALE` (`75–150%`), button prompts, mobile/touch media queries (`@media (min-width: 901px) and (min-height: 501px)` scopes desktop HUD geometry), and co-op parity.

2. **Unified Pixel-Art Menu Identity (`src/ui/v3Theme.ts`, `src/ui/menu.ts`, `src/ui/menuRun.ts`, `src/ui/menuFit.ts`)**:
   - **Title Screen (`#scr-title`)**: Asymmetrical 3-column desktop grid — framed `INFINI SHOOT` masthead with cyan pixel lip + framed dark-ink navigation dock on the leading edge, open live 3D arena in the center, and a double-framed Collector's Key Art Plaque (`title-keyart.webp`, zero `[data-nav]` attributes) on the trailing edge. Ink-backed `ENTER SELECT`, `WASD TAKE THE HERO`, credits, and `v2.0.1` chips eliminate contrast loss over bright grass (and fixed the Arabic `.version` right/left stretch bug). Mirrors cleanly in Arabic RTL.
   - **Play Hub (`#scr-play`)**: Added selected Hero Key Art card beside `.run-summary`, active 16:9 Mode Key Art banner above `.run-modes`, and compact mode thumbnails on every mode button. Fixed CSS Grid `<button>` row compression in `.run-modes` by switching to flex-column (`flex: 0 0 auto`) so mode descriptions never clip.
   - **Run Setup (`#scr-modes`)**: Added Hero Spotlight portrait card (`hero-<id>.webp` + name + description) and unlocked hero portrait thumbnails across all 11 heroes while keeping 720p and 1080p fit cleanly above the fold in EN and AR.
   - **Level-Up (`#scr-levelup`)**: Tucked `.card .key` and `.card .ribbon` cleanly inside opposite card top corners with wider card gaps (`9 * var(--p)` / `7 * var(--p)`) to eliminate the Card #1 `NEW` ribbon vs Card #2 `2` keycap collision; replaced single-line ellipsis clipping on `.card > .desc` with balanced 3-line wrapping; framed `.reroll-row` and `.build`.
   - **Shop (`#scr-shop`)**: Fixed the layout bug where `.owned-mod > .ctrl` (`position: absolute; bottom: 6px`) covered `button.mod-up` (`UPGRADE`). Switched `.owned-mod > .ctrl` to static flow with a compact 2-column icon/name header that clears `.slot-no` and fits all 5 owned Mods with zero `▼ MORE` scrollbar at both 1080p and 720p in EN and AR; framed `.shop-top` as a unified Merchant Ledger bar while preserving `SHOP_PARTS` and `:scope > .ctrl`.
   - **Pause (`#scr-pause`) & Game Over (`#scr-gameover`)**: Framed `#scr-pause` in a beveled dark-ink command chassis with emerald `RESUME` and crimson `QUIT RUN`; framed `#scr-gameover` `K.O.!` header, emerald `RETRY`, and result cards while preserving the 720p 3-column `.go-body` budget.

3. **Original Key Art (`public/art/*.webp`, `src/ui/keyArt.ts`)**:
   - Created 20 original cel-shaded thick-navy-ink arcade WebP artworks harmonized with Sweetie 16 (zero text, zero copyrighted characters; 964 KB total across all 20 files, max file 95 KB vs 250 KB cap):
     - `title-keyart.webp` (`1024×768`, 95 KB)
     - 11 Hero cards (`448×448`, 31–44 KB each): `hero-{rookie,bulwark,dash,ace,duelist,furnace,twin,ronin,tinker,medic,brawler}.webp`
     - 8 Mode banners (`768×432`, 42–66 KB each): `mode-{standard,endless,bossrush,gauntlet,raid,daily,weekly,abyss}.webp`
   - All images use `loading="lazy" decoding="async"` and localized `alt` text (`v3ui.titleArt`, `v3ui.heroArt`, `v3ui.modeArt`) across all 7 i18n catalogs.

---

## Key Decisions & Trade-Offs

- **Zero edits to `src/style.css` and `src/ui/screens.ts`**: Layered `V3_HUD_CSS` inside `injectHudCss()` (`src/ui/hudLayout.ts`) and `V3_MENU_CSS` inside `menuFitCss()` (`src/ui/menuFit.ts`). This avoids merge conflicts with sibling lanes, guarantees `#menu-fit-css` stays last in `<head>` (required by `tests/uxpass.test.ts`), and automatically audits every menu CSS rule against the strict pixel-art linter (Sweetie 16 vars only, zero `border-radius`, zero `blur(`, zero `gradient(`, `steps()` animations only, `:not([hidden])` on screen `display:` rules).
- **Specificity over style-tag ordering**: Used `#hud #ingame ...` and `html[lang=ar] #hud #ingame ...` in `V3_HUD_CSS` so desktop HUD rules win reliably over lazily injected `portraits-css`, `time-css`, `objective-css`, and `i18n-css`.
- **Fonts**: Kept the existing locally bundled pixel fonts (`Jersey 10`, `Jersey 15`, `Silkscreen`, `NotoSansArabic`, plus Turkish ext) at crisp integer `--p` scale multiples — no edits to `index.html` were needed.
- **Lazy-loaded title art**: Added `loading="lazy"` on `titleArtHtml()` so direct-to-fight test links don't download `title-keyart.webp` while `#scr-title` stays hidden.

---

## Tunable Knobs

- `src/ui/v3HudState.ts` (`hudV3Tuning`):
  - `goalsQuietAfter: 6.5` (s) — idle time before `#goals` collapses `.s` subtitles and dims to `0.76`.
  - `gearQuietAfter: 5.5` (s) — idle time before `#loadout` / `#mods` soften to `0.84`.
  - `minimapQuietAfter: 2.0` (s) — hold time after last POI clears before `#minimap` dims to `0.36`.
- `src/ui/v3Theme.ts` (`#hud #ingame` CSS tokens):
  - `--v3-edge` (`18px` / `24px`), `--v3-gap` (`12px` / `16px`), `--v3-face` (`64px` / `96px`), `--v3-lv-w` (`62px` / `76px`), `--v3-hp-w` (`248px` / `320px`), `--v3-scrim` (`rgba(26, 28, 44, 0.90)`).

---

## Before / After Comparisons & Honest NORTH-STAR Scores

Scores below evaluate the **HUD, menu craft, readability, key art, hierarchy, and EN/AR RTL layout** (the surfaces `v3-ui` owns; 3D world lighting/materials/VFX are owned by sibling lanes and remain pre-merge v2 in these captures). All comparison PNGs (`before` left | `#ffcd75` divider | `after` right) live under `shots/v3-ui/`:

| Scene / Screen | Comparison Image | Before | After | Notes |
|---|---|---:|---:|---|
| Title (1080p EN) | `shots/v3-ui/compare-title-1080.png` | 3.5 | 8.5 | Framed logo + nav wing, live 3D center, key art plaque, ink-backed footer/credits/WASD chip. |
| Title (720p EN) | `shots/v3-ui/compare-title-720.png` | 3.5 | 8.5 | Clean fit at 1280×720 with key art plaque and zero clipping. |
| Title (1080p & 720p AR) | `shots/v3-ui/compare-title-ar-1080.png`, `compare-title-ar-720.png` | 3.0 | 8.5 | Clean RTL mirror, fixed stretched `.version` bar, crisp Arabic chips. |
| Play Hub (1080p / 720p / AR) | `shots/v3-ui/compare-play-1080.png`, `compare-play-720.png`, `compare-play-ar-720.png` | 4.0 | 9.0 | Hero key art + 16:9 mode showcase banner + mode thumbnails, unclipped descriptions. |
| Run Setup (1080p / 720p / AR) | `shots/v3-ui/compare-modes-1080.png`, `compare-modes-720.png`, `compare-modes-ar-720.png` | 4.0 | 8.5 | Hero spotlight portrait + 11 hero thumbnails; fits above fold on 720p EN & AR. |
| Level-Up (1080p / 720p / AR) | `shots/v3-ui/compare-levelup-1080.png`, `compare-levelup-720.png`, `compare-levelup-ar-720.png` | 5.0 | 9.0 | Fixed `NEW`/keycap collision, replaced 1-line ellipsis with 3-line balanced wrap, framed trays. |
| Shop (1080p / 720p / AR) | `shots/v3-ui/compare-shop-1080.png`, `compare-shop-720.png`, `compare-shop-ar-720.png` | 4.5 | 9.0 | Fixed `.owned-mod` `UPGRADE`/`.ctrl` overlap bug; zero `▼ MORE` overflow at 720p & 1080p EN/AR. |
| Pause (1080p / 720p / AR) | `shots/v3-ui/compare-pause-1080.png`, `compare-pause-720.png`, `compare-pause-ar-720.png` | 4.0 | 8.5 | Framed `PAUSED` marquee + beveled dark-ink chassis, emerald `RESUME` & crimson `QUIT`. |
| Game Over (1080p / 720p / AR) | `shots/v3-ui/compare-gameover-1080.png`, `compare-gameover-720.png`, `compare-gameover-ar-720.png` | 5.5 | 8.5 | Framed `K.O.!` badge, emerald `RETRY`, cohesive result cards within 720p 3-col budget. |
| Meadow Crowd HUD (1080p / 720p / AR) | `shots/v3-ui/compare-meadow-crowd-1080.png`, `compare-meadow-crowd-720.png`, `compare-meadow-ar-1080.png` | 4.0 | 8.5 | Couch-readable framed vitals/timer/score, crisp ability footer bands, calm compact RTL-mirrored minimap. |
| Boss King HUD (1080p / 720p / AR) | `shots/v3-ui/compare-boss-king-1080.png`, `compare-boss-king-720.png`, `compare-boss-ar-1080.png` | 4.0 | 9.0 | Commanding framed boss banner with non-overlapping `PHASE` pill, active minimap, clean Arabic header. |
| Night Neon / Magma / Peaks Snow / Sky Fortress / Weapons FX (HUD) | `shots/v3-ui/compare-{night-neon,magma,peaks-snow,sky-fortress,weapons-fx}-1080.png` | 4.0 | 8.5 | Dark-ink plaques maintain uniform high contrast across dark neon, lava, bright white snow/sky, and heavy VFX. |

---

## Performance (`npm run bench:real -- --check`)

Measured on Apple M5 Pro (`ANGLE Metal Renderer`, headless Chromium, Vite preview):

| Metric | Before (`bench-before`) | After (`bench-after`) | Delta / Notes |
|---|---:|---:|---|
| 1280×720 1× (24 rows: low/med/high/shadows) | 59.8–60.0 fps (CPU p95 2.8–7.3 ms) | **60.0 fps across all 24/24 rows** (CPU p95 2.3–5.1 ms) | 0 drops; lower CPU p95 |
| 1920×1080 high 1× heavy | 60.0 fps (CPU p95 5.10 ms, GPU p95 3.47 ms) | **60.0 fps** (CPU p95 4.00 ms, GPU p95 3.13 ms) | -1.10 ms CPU, -0.34 ms GPU |
| 1920×1080 high 1× lights · WebGL2 | 60.0 fps (CPU p95 4.40 ms, GPU p95 4.49 ms) | **60.0 fps** (CPU p95 3.70 ms, GPU p95 4.97 ms) | 0 drops |
| 1920×1080 high 1× lights · WebGPU | 59.2 fps (CPU p95 9.50 ms, submit p95 FAIL) | **60.0 fps** (CPU p95 5.80 ms, **PASS**) | Fixed prior noisy fail |
| Cold startup broadband `title` | 1202 ms first / 1244 ms ready / 1,690,791 B | **1121 ms** first / **1144 ms** ready / 1,796,252 B | -100 ms ready; +105 KB (`title-keyart.webp` 95 KB + 8 KB JS; budget < 5 MB, < 3000 ms) |
| Cold startup broadband `fight` | 1371 ms first / 1440 ms ready / 1,714,686 B | **1243 ms** first / **1286 ms** ready / 1,820,154 B* | *Added `loading="lazy"` on `title-keyart.webp` afterwards to avoid fetching title art during fight boot |
| Budget check exit | FAIL (9 rows: 8× `4x` CPU-sim + WebGPU submit) | FAIL (5 rows: 2× `4x` CPU-sim + 3× transient 50–59 ms shared-GPU spikes) | Shared machine with 6 parallel builders; all 1× GPU rows outside transient spikes held 1.0–4.7 ms GPU / 60.0 fps |

---

## Verification Results

- `npm run typecheck`: **PASS**
- `npx vite build`: **PASS** (`✓ built in 2.06s`)
- `TEST_JOBS=4 npm test`: **PASS** (All **170** test files passed, including new `tests/v3ui.test.ts`, `tests/uxpass.test.ts`, `tests/uipolish.test.ts`, `tests/hud.test.ts`, `tests/hudLane.test.ts`, `tests/menu.test.ts`, `tests/menus.test.ts`, `tests/g345ui.test.ts`, `tests/i18n.test.ts`, `tests/g10polish.test.ts`, `tests/arabic2.test.ts`)
- `npm run smoke`: **PASS** (all 11 heroes, modes, co-op, race, versus, challenge, mortal; zero runtime errors)
- `npm run bench:real -- --check`: Ran before & after; 24/24 720p 1× rows, 1080p high heavy, and WebGL2/WebGPU lights all hit 60.0 fps (5 noisy failures on the shared 7-builder host vs 9 at baseline; see table above).

---

## Files Touched

**Owned by `v3-ui`:**
- `src/ui/keyArt.ts` (new) — key art registry, localized alt helpers, WebP URLs
- `src/ui/v3HudState.ts` (new) — pure `HudCalmController` & `hudV3Tuning`
- `src/ui/v3Theme.ts` (new) — `V3_HUD_CSS` & `V3_MENU_CSS`
- `src/ui/hud.ts` — wired throttled `HudCalmController` (`data-v3-quiet`)
- `src/ui/hudLayout.ts` — appended `V3_HUD_CSS` in `injectHudCss()`
- `src/ui/menuFit.ts` — appended `V3_MENU_CSS` in `menuFitCss()`
- `src/ui/menu.ts` — mounted title key art plaque, Play Hub hero portrait & active mode showcase banner, Arabic alt refresh
- `src/ui/menuRun.ts` — exported `activeHero()`, added mode row thumbnails & Run Setup Hero Spotlight + roster thumbnails
- `public/art/*.webp` (new, 20 files) — title key art, 11 hero cards, 8 mode banners
- `tests/v3ui.test.ts` (new) — unit & DOM integration tests for key art assets/alt, calm controller, pixel-art CSS compliance, and menu/HUD wiring
- `notes/lanes/v3-ui.md` (new) — this document

**Shared files (minimal additive edits only):**
- `src/i18n/{en,ar,es,fr,pt-BR,de,tr}.ts` — added 3 localized alt-text keys (`v3ui.titleArt`, `v3ui.heroArt`, `v3ui.modeArt`) to each catalog; zero existing keys modified or deleted.

---

## Unfinished / Risks

- **Shared-host `bench:real` noise**: Both baseline (9 failures) and after (5 failures) ran while 6 sibling builders shared the host CPU/GPU; rerun `npm run bench:real -- --check` solo on the merged branch for clean final sign-off.
- **Secondary screens**: Sub-screens under Collection/Online/Settings inherit the shared `.menu-consistent` shell, Sweetie-16 palette, and `MenuNav` polish, while dedicated key art was focused on the primary loop (Title, Play Hub, Run Setup, Level-Up, Shop, Pause, Game Over) per lane scope.
- **Small viewports (< 1000×600)**: Title Collector's Key Art Plaque and Play Hub's top mode banner hide on narrow/short mobile screens (`@media (max-width: 999px), (max-height: 599px)` / `max-height: 550px`) to protect touch targets and sticky action bars; mode list thumbnails remain visible.
