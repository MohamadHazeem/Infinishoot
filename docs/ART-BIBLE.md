# InfiniShoot Art Bible

Standing visual guide for Gate 6 and beyond (authored in lane `g6-models`). Colour management stays disabled (`THREE.ColorManagement.enabled = false`), so every hex code below is the exact sRGB colour authored in code and intended on screen.

---

## 1. What "Premium Mega Man Legends Charm" Means Here

InfiniShoot aims for **cheerful, saturated, toy-like late-90s 3D anime** — the warmth and readability of *Mega Man Legends* / *The Misadventures of Tron Bonne*, rebuilt with disciplined modern craft. PS1 hardware traits (vertex snap, gentle affine warping, low internal render resolution, optional dithering) exist for **tactile warmth**, never horror, noise or visual mush, and remain tunable through the Retro Strength setting.

| Principle | Do | Don't |
| --- | --- | --- |
| **Form & bevels** | Tapered trapezoidal armour (`heroTaperBox`, `taperBox`), revolved smooth curves (`LatheGeometry` domes, swelling Mega Buster barrels, flared bell-bottom boots), oversized heads, chunky cuffs, collars and soles. | Raw un-tapered stacked cubes, double overlapping occluded spheres, skinny hyper-real proportions, flat floating sticker planes on curved heads. |
| **Colour & value** | Bright candy-saturated albedos, warm sunlit key highlights paired with cool blue-violet bounce shadows (`#c3cce2`–`#d5dcef`), crisp dark indigo ink outlines (`#1a1c2c`, lifted toward `#94b0c2` at night). | Muddy brown/grey desaturation, pure `#000000` shading washes, gritty rust/scratches, desaturated realistic military palettes. |
| **Surface paint** | Small (`32×32` material glazes, `64×64` faces), nearest-neighbour, mipmap-free hand-painted canvas textures (`heroModelTextures.ts`, `enemyModels.ts`) carrying soft brush dabs, crisp cel specular strips, fine panel seams and tiny rivet dots. | High-resolution photoreal albedo/normal maps, blurry bilinear filtering, noisy procedural per-pixel static, bare untextured matte plastic. |
| **Expression & soul** | Painted oversized glossy anime eyes (`64×64` nearest), arched winged lashes, luminous lower iris crescents, per-hero brow personalities, cheeky angled monster eyebrows and bouncy squash/stretch animation. | Modelled eye sockets on heroes, empty dead-stare box rectangles, gloomy/grimdark enemy visages, stiff sliding cylinders. |
| **Combat readability** | Reserve enemy-bullet magenta (`#ff3df0`) strictly for hostile projectiles and muzzle pilot sparks; reserve pure `#ffffff` vertex colour (`r+g+b >= 2.9`) on enemy meshes strictly for glowing night eyes; keep hero x-ray, aim ring and danger telegraphs legible over crowds of 150–300+. | Give friendly shots `#ff3df0`, paint large enemy shells pure `#ffffff` (blows out night glow), bury top-down silhouette hooks beneath the waist where the 55–65° camera cannot see them. |

---

## 2. Camera & Current-Game Reference Frames

InfiniShoot renders from a **yaw-locked elevated 3/4 perspective (~55–65° pitch)** with narrow FOV and aim look-ahead. Because players read the top 40% of every character first, every hero and enemy identity must solve its **crown, shoulder/wing width and forward pointer** before adding lower-body trim.

| Bright Meadow (day baseline, 1280×720) | Neon City (night + rain baseline, 1280×720) |
| --- | --- |
| ![Bright Meadow baseline](art-bible/ref-meadow-before.png) | ![Neon City baseline](art-bible/ref-night-before.png) |

| Stage Boss at Sunset (baseline, 1280×720) | 150-Enemy Crowd Readability Check (baseline, 1280×720) |
| --- | --- |
| ![Boss fight baseline](art-bible/ref-boss-before.png) | ![150-enemy crowd baseline](art-bible/ref-crowd150-before.png) |

---

## 3. Canonical Proportions & Triangle Budgets

### 3.1 Heroes (`src/game/heroModel.ts`, `heroModelParts.ts`)

Coordinate frame: `+Y` up, `+Z` forward (yaw `0`), `+X` hero-right, collision radius `0.45 m`, planted boot soles flush at `y = 0.00 m`.

- **Canon height:** **~2.7–2.9 heads tall** (classic Legends ~3-head hero silhouette):
  - Total standing height: `~1.96 m` (crown crest apex `y = 1.97 m`).
  - Head shell: pivot `y = 1.49 m`, diameter `0.73 m` face / `0.84 m` cowl helmet (38% of height).
  - Torso carapace: waist `y = 0.69–0.86 m`, V-tapered breastplate `y = 0.78–1.22 m` (width `0.42 m` waist → `0.63 m` shoulders).
  - Arms: shoulder pivot `(±0.39, 1.12, 0)`, sleeve length `0.24 m`, forearm gauntlet / bulbous Mega Buster tip at local `y = -0.70 m` (`muzzle` at `0.85 m` forward, `0.38 m` right).
  - Articulated 2-bone legs (for slope/step IK): hip pivot `(±0.20, 0.62, 0)`, thigh length `0.27 m`, knee pivot local `y = -0.27 m`, lower flared bell-bottom boot + bevelled sole length `0.35 m` (`0.62 - 0.27 - 0.35 = 0.00 m`).
- **Hard triangle budget:** **400–1,000 triangles** per hero (enforced by `tests/g6models.test.ts` on both standalone identity rigs and rigs wearing `attachHeroGear`).
- **RigOverlay part budget:** `<= 48` mesh parts (`MAX_RIG_PARTS = 48`), including mechanic gear and all 5 wardrobe accessories. All 7 solid hero materials (`armor`, `armorDark`, `accent`, `skin`, `suit`, `red`, `hair`) carry shared `32×32` nearest-neighbour multiplicative maps (`heroPaintMaps()`) and remain eligible for LOW-preset `RigOverlay.batchPlates()` merging.
- **Materials & co-op colour separation:** In solo, `armor` follows the selected `SkinDef` (and `armorDark` = `armor × 0.68`). In co-op, `armor` carries the assigned team slot colour while `accent`, `suit`, `hair`, `gem` and `iris` stay driven by the player's skin.

| Hero | Build `[W, H]` | Weight | Face Style | Signature Top-Down / 3/4 Cue | Standalone Tris | With Kit Gear | Meshes (Max) |
| --- | :---: | :---: | --- | --- | ---: | ---: | :---: |
| **Rookie** | `[1.00, 1.00]` | `1.00` | `bright` | Classic gold crest ridge, twin crimson ear fins, scout thruster fin | 622 | 622 | 34 / 48 |
| **Bulwark** | `[1.18, 1.02]` | `1.48` | `bold` | Sloped fortress pauldrons with gold caps, jaw guards, chest slab | 706 | 706 | 37 / 48 |
| **Dash** | `[0.90, 0.98]` | `0.78` | `sly` | High crimson racing collar, forked twin streaming ribbons, ear winglets | 650 | 650 | 35 / 48 |
| **Ace** | `[0.96, 1.06]` | `0.94` | `sharp` | Asymmetric commander V-fin + jewel spire, targeting monocle, wing booster | 682 | 682 | 37 / 48 |
| **Duelist** | `[0.86, 1.12]` | `0.84` | `sharp` | Tall feather helmet plume, wrap scarf, gold-hemmed split swallowtail cape | 646 | 728 | 39 / 48 |
| **Furnace** | `[1.30, 0.90]` | `1.62` | `fierce` | Squat heavy firebox pack, glowing ember grate, smokestack chimney | 646 | 746 | 40 / 48 |
| **Twin** | `[0.88, 0.92]` | `0.82` | `sly` | Harlequin split torso, swapped left limb accent, cyan mirror visor & spire | 646 | 682 | 38 / 48 |
| **Ronin** | `[1.02, 1.04]` | `1.04` | `sharp` | Wide conical straw kasa hat, layered sode shoulder plates, long forearm katana | 634 | 838 | 42 / 48 |
| **Tinker** | `[0.94, 0.94]` | `0.92` | `freckle` | Oversized aviator goggles on brow, cog tool backpack, waist satchels, wrench | 634 | 938 | 42 / 48 |
| **Medic** | `[0.95, 1.00]` | `0.90` | `gentle` | White field cap with top red cross, head mirror, shoulder capelets, med pack | 634 | 930 | 42 / 48 |
| **Brawler** | `[1.20, 0.98]` | `1.42` | `bold` | Oversized crimson boxing gloves, spiky triple crest, headband, champ belt | 622 | 958 | 42 / 48 |

![Refreshed Hero Contact Sheet](art-bible/heroes-sheet.png)

### 3.2 Enemy Scale Tiers & Mesh Budgets (`src/game/enemyModels.ts`)

Every standard enemy type merges into **one indexed `InstancedMesh`** (1 shaded body draw + 1 inverted-hull outline group draw) textured by the shared `32×32` nearest-neighbour enamel glaze `enemyPaintTexture()` with subtle baked warm-top / cool-indigo-bottom vertex shading (`shadeEnemyGeometry`). Pure `#ffffff` vertices bypass both `biomePaint()` and `shadeEnemyGeometry()` so night eyes stay glowing.

| Tier | Collision Radius | Target Triangles | Vertex Cap (incl. biome props) | Examples |
| --- | :---: | :---: | :---: | --- |
| **Swarm / Flyer** | `0.35–0.44 m` | 180–410 | `< 600` | Swarmer (320t), Zippy (368t), Bumble Bee (402t), Jellet (292t) |
| **Core Infantry** | `0.48–0.65 m` | 190–580 | `< 750` (`bopper < 1100` legacy contract) | Bopper (386t), Blaster Bot (348t), Sniper Bot (360t), Ka-Boomer (412t), Rhino (338t), Hop Frog (544t), Shield Bot (196t), Dirt Digger (488t), Mortar Toad (572t), Medi Bot (348t) |
| **Heavy / Anchor** | `0.75–1.05 m` | 210–520 | `< 750` | Chonk (416t), Jelly (256t), Bastion (212t), Spinner (500t), Hive Pylon (300t) |
| **Elite** | `1.6×` base scale | reuses base mesh | same batch | Thicker `1.75 px` glowing outline + rotating ground hex ring |
| **Mini-Boss / Boss** | `1.20–2.40 m` | 650–1,200 | phase-damage `modelDetail` attr | King Bopper (1118t), Rampage Rex (658t), Hive Queen (1116t), Omega Overlord (784t) |

![Refreshed Common Enemy Contact Sheet](art-bible/enemies-sheet.png)

---

## 4. Palette System

### 4.1 Shared Foundation & Reserved Gameplay Colours

- **UI palette:** Sweetie 16 CSS variables in `src/style.css` (strict pixel-art borders, `--p` pixel scale, zero blur/gradients/border-radius).
- **Character ink & outlines:** Day outline `#1a1c2c`, night outline lift `#94b0c2` (`0.75` blend), elite outline `#ffcd75` (or modifier glow), structural dark metal `#242947` / `#2b2f4a`, mid steel `#5c6e8e`, non-glowing bright ivory highlight `#eef3f8` (RGB sum `2.85 < 2.90` so it never triggers night-eye emission).
- **Reserved functional hues:**
  - `#ff3df0` — **Enemy projectiles** (and tiny recessed enemy cannon bore pilot sparks). Never used on friendly shots.
  - `#ffffff` (enemy vertex colour, RGB sum `>= 2.90`) — **Night-glow enemy eye mask**, tinted toward `biome.eyeColor` (`#fff2a8` default, `#5ef2ff` in Neon City, `#ffcd75` in Haunted Meadow).
  - `#ff2d4a` / `#ff3d5a` — Danger zones, charge lines, sniper beams, blast telegraphs.
  - `#73eff7` — Solo hero aim ring, shield-bot powered barrier rim, refractor cores, rewind/cyan energy.
  - `#b13eec` — Ethereal armour halo, mirror-bot beams.
  - `#a7f070` — Swarm three-dot brood crest, medic healing pulses.
  - `#ffcd75` / `#ffd23f` — Plated rear weak-point stripe, elite gold accents, XP/chest/coin reward highlights.

### 4.2 Biome Palettes & Enemy Biome Skins (`src/data/biomes.ts`, `src/render/biomeSkins.ts`)

Native biome foes (`bee`, `shark`, `snowball`, `slug`, `soldier`, `kite`), bosses, mini-bosses and treasure Goldbugs keep their authored palettes. Regular shared enemies blend `bodyColor` toward `skin.body` by `mix` and `accentColor` toward `skin.trim` by `0.55`.

| Biome Key | Name | Fog | Wall / Cap / Pillar | Sun RGB | Sky RGB | Ground RGB | Enemy Skin Body / Trim (`mix`) | Notes |
| --- | --- | :---: | --- | --- | --- | --- | --- | --- |
| `meadow` | Bright Meadow | `#9fd8ff` | brick / `#fff4c9` / `#ffd6f0` | `0.72, 0.66, 0.52` | `0.50, 0.56, 0.78` | `0.36, 0.30, 0.40` | `#a7f070` / `#ffcd75` (`0.18`) | Loop 1 S1; grass `#5fcf4a`, warm day baseline |
| `meadow:autumn` | Autumn Meadow | `#f4c8a0` | brick / `#ffe2b0` / `#ffd9a8` | `0.76, 0.66, 0.50` | `0.54, 0.52, 0.68` | `0.40, 0.32, 0.32` | `#ef7d57` / `#ffcd75` (`0.36`) | Amber foliage `#ef7d57` / `#ffb627` |
| `meadow:haunted` | Haunted Meadow | `#5d275d` | `#86719e` / `#ef7d57` / `#b13e53` | `0.70, 0.46, 0.35` | `0.46, 0.36, 0.65` | `0.36, 0.25, 0.40` | `#b13eec` / `#a7f070` (`0.32`) | Night `0.85`, eye glow `#ffcd75` |
| `dunes` | Sunset Dunes | `#ffc58f` | sandstone / `#ffe9c4` / `#ffd0a8` | `0.78, 0.68, 0.54` | `0.58, 0.52, 0.62` | `0.42, 0.32, 0.34` | `#efb77a` / `#ffcd75` (`0.35`) | Warm peach-apricot sand & emerald cactus `#3fbf6a` |
| `dunes:night` | Night Dunes | `#7a7ad8` | `#d8d0ff` / `#bfe8ff` / `#b8c8ff` | `0.62, 0.60, 0.72` | `0.42, 0.44, 0.70` | `0.30, 0.26, 0.42` | `#8f9edb` / `#73eff7` (`0.36`) | Night `1.0`, glowing crystal rocks |
| `peaks` | Frosty Peaks | `#cfe8ff` | iceBrick / `#ffffff` / `#d8f0ff` | `0.58, 0.60, 0.66` | `0.50, 0.58, 0.80` | `0.38, 0.42, 0.56` | `#8dd9ee` / `#f4f4f4` (`0.38`) | Cool powder snow & sky-blue ice reflections |
| `peaks:aurora` | Aurora Peaks | `#5fb8c0` | `#a8e8e0` / `#d8fff4` / `#b8f0e0` | `0.46, 0.60, 0.62` | `0.40, 0.34, 0.66` | `0.26, 0.42, 0.46` | `#77d6bb` / `#f4f4f4` (`0.40`) | Mint-teal snow tint with violet sky fill |
| `magma` | Magma Isle | `#b0517a` | obsidian / `#ff9f3d` / `#c8a2ff` | `0.90, 0.56, 0.40` | `0.46, 0.36, 0.62` | `0.56, 0.28, 0.24` | `#753d4b` / `#ff9b55` (`0.40`) | Plum obsidian (never dead black) vs unlit lava |
| `magma:ashen` | Ashen Magma | `#a8706a` | `#b8b4bc` / `#ffb627` / `#c8c0c8` | `0.92, 0.60, 0.42` | `0.46, 0.42, 0.50` | `0.56, 0.32, 0.26` | `#566c86` / `#ffcd75` (`0.48`) | Cool basalt slate lifted by amber caps (`duskFrom 0.5`) |
| `neon` | Neon City | `#33205e` | concrete / `#2c2c58` / `#9aa8e0` | `0.52, 0.46, 0.66` | `0.40, 0.38, 0.62` | `0.42, 0.24, 0.44` | `#6466bb` / `#73eff7` (`0.30`) | Night `0.62`, enemy tint `#f0d4ff`, eye glow `#5ef2ff` |
| `factory` | Toy Factory | `#ffd9b8` | primary blocks / `#ffffff` / `#ffe8a8` | `0.74, 0.68, 0.60` | `0.56, 0.54, 0.74` | `0.42, 0.36, 0.42` | `#f9a64c` / `#41a6f6` (`0.44`) | Play-mat tile hues + primary block accents |
| `sky` | Sky Fortress | `#b4e2ff` | skyBrick / `#ffcd75` / `#eef0fc` | `0.74, 0.68, 0.54` | `0.50, 0.60, 0.86` | `0.40, 0.40, 0.56` | `#b8d7ec` / `#ffcd75` (`0.40`) | Cream stonework, gold trim over drifting cloud sea |
| `candy` | Candy Kingdom | `#f6c2e2` | `#f4b4cb` / `#fff4d8` / `#ff7eb6` | `0.76, 0.66, 0.60` | `0.58, 0.53, 0.70` | `0.40, 0.32, 0.40` | `#ff7eb6` / `#a7f070` (`0.48`) | Pastel frosting ground `#f8c6da`, enemy tint `#ffe4f4` |
| `ruins` | Sunken Ruins | `#358caa` | `#8fc7ba` / `#bcebd5` / `#73eff7` | `0.50, 0.68, 0.68` | `0.36, 0.60, 0.76` | `0.25, 0.42, 0.46` | `#38b7a1` / `#73eff7` (`0.42`) | Jade-aqua flagstone, coral rock accents `#ef7d57` |

### 4.3 Faction Palettes

| Faction | Members | Primary Hue Family | Accent / Trim | Structural Shade | Eye / Material Read |
| --- | --- | --- | --- | --- | --- |
| **Heroes (Adventurers)** | 11 playable heroes | Cobalt `#2f7bff` (Rookie default) or vibrant co-op/skin hue | Warm gold `#ffd23f` + gem `#ff3d5a` | Navy undersuit `#2b2f4a` | Painted `64×64` anime face on peach `#ffd7b0` |
| **Clockwork Hoppers** | Bopper, Zippy, Chonk, King Bopper | Candy pink `#ff5e8a`, mint `#3de0c8`, lilac `#9b6bff` | Gold `#ffd23f` / pink `#ff7eb6` | Slate ink `#242947` | Oversized cyclops eye + angled brow + glossy ceramic |
| **Artillery & Demolition** | Blaster, Burst, Spin, Sniper, Ka-Boomer, Mortar Toad | Amber `#ff9f3d`, emerald `#38b764`, violet `#a35cff`, navy `#333c57`, coral `#ef7d57` | Sky `#4fc3ff`, gold `#ffcd75`, alert red `#ff3d5a` | Dark barrel `#242947` + steel `#5c6e8e` | Recessed slit visor or frantic cyclops + muzzle tip cues |
| **Vanguard & Diggers** | Rhino, Shield Bot, Bastion, Dirt Digger, Tunnel Bruiser | Crimson `#ff3d5a`, sky `#4fc3ff`, emerald `#38b764`, terracotta `#ef7d57` / `#b86f50` | Gold `#ffcd75`, cyan barrier `#73eff7` | Dark treads `#242947` + ivory drill `#eef3f8` | Heavy shields, horns, yellow hard-hat + ember rear battery |
| **Support Corps** | Medi Bot | Crisp ceramic `#f4f4f4` | Medical emerald `#38b764` | Slate visor `#242947` | Bold green cross duplicated on both front and top crown |
| **Bio-Swarm & Ooze** | Swarmer, Jelly, Jellet, Hop Frog, Bumble Bee, Hive Queen | Indigo `#7b5cff`, lime `#7ddc4a` / `#a7f070`, honey `#ffcd75` | Bubblegum `#ff7eb6`, ivory shine `#eef3f8`, tangerine `#ff7a2f` | Deep indigo `#242947` | Rounded glossy silhouettes, rosy cheeks or swept wings |
| **Refractor Constructs** | Hive Pylon, Mirror Bot, Prism Bot | Violet `#9b6bff`, cyan `#73eff7`, gold `#ffcd75` | Electric cyan `#4fc3ff` / `#73eff7`, arcane lilac `#b13eec` | Pedestal `#242947` + steel `#5c6e8e` | Faceted octahedron crystal apex + floating vanes |

---

## 5. Hero Face Sheet & Expression Spec (`src/game/heroModelFaces.ts`)

- **Resolution & filtering:** `64×64` transparent RGBA canvas texture (`FACE_SIZE = 64`), `NearestFilter` magnification/minification, `generateMipmaps = false`, `NoColorSpace`, mounted on a 12-triangle curved spherical patch (`curvedFacePatch(0.372)`) so edges never lift off or clip the head in 3/4 view.
- **Anatomy:**
  - Deep indigo-ink arched upper lash (`#1a1c3c`, `lashMid #2c2f5c`) with outer winged corner flicks and a thin upper eyelid crease (`#c88d72`).
  - Rounded `#ffffff` sclera shaded across its top 3 rows with cool lavender `#cfe0fa` under-lash shadow.
  - 4-value iris derived dynamically from the skin's `iris` hex: outer rim (mixed 56% toward `#121633`), saturated midtone, bright lower luminous bounce crescent (mixed 52% toward `#fff9cc`), deep oval pupil (mixed 78% toward `#0d1026`), large upper-left specular pill + tiny lower-right sparkle dot.
  - Sculpted 2×2 cel nose shade (`#d99878`) with 2×1 warm specular dot (`#ffeedc`).
  - Rosy elliptical cheek blush (`#ff8ea3`) with crisp twin shine dots (`#ffd6de`); Tinker adds warm dot freckles (`#b86f50`).
- **Six runtime expression states** (swapped locally in `Player.updateFace`):
  1. `normal` — open glossy eyes, personality-specific brow tilt and smile/smirk.
  2. `blink` — relaxed curved lashes every `2.5–5.0 s` for `0.12 s`.
  3. `focus` — narrowed eyes (`+6 px` lid drop), sharp knit V-brows, clenched gleaming teeth while charging the right-click shot.
  4. `happy` — bold laughing `^ ^` crescent eyes, strong blush, open teeth-and-tongue grin on level-ups, chests, evolutions and stage-clear victory.
  5. `hurt` — squeezed comic `> <` lashes, raised distressed brows, cyan panic sweatdrop (`#73eff7`), wide wincing gasp (`0.6 s` after HP drops).
  6. `ko` — bold crossed `X` eyes with tinted center glint, squiggly knocked-out mouth while downed/dead.

![Hero 6-Expression Face Sheet](art-bible/faces-sheet.png)

![Hero 7 Personality Presets](art-bible/face-styles-sheet.png)

---

## 6. Silhouette Rules (Gameplay Zoom & 150-Enemy Crowds)

1. **Top-down first:** At 55–65° camera pitch, hats, crests, ear-fins, mortar mouths, nurse crown crosses, shield battlement rims, crooked bomb fuses and swept wing V-angles carry recognition. Never rely solely on chest decals.
2. **Variant separation:** Enemies that share a base `Model` key carry distinct structural appendages so players spot lethal threats immediately without hovering:
   - `bopper` (single bobble antenna) vs. `zippy` (tall twin rabbit jet-ears + rear fins) vs. `chonk` (wide gold sumo pauldrons + bolt dome cap).
   - `shooter` (collared barrel with `#ff3df0` pilot bore + beacon) vs. `sniper` (extended rail barrel + red roof scope + fins) vs. `spinner` (4-way rotary nozzle ring + top rotor bar) vs. `burster` (twin parallel barrels + drum magazine).
   - `exploder` (crooked bent rope fuse + starburst spark, separating it cleanly from upright `bopper` antennae) vs. `bombcourier` (gold satchel backpack + pennant tag).
   - `shielder` (beveled kite scutum + ember rear core cueing flanks) vs. `bastion` (horned dual fortress spikes atop the shield rim).
3. **Hostile heading cue:** Every enemy places high-contrast eyes/visors, horns, drills or cannons strictly along `+Z` and secondary thruster/battery/stinger silhouettes along `-Z`, making telegraphed lunges, charges and shield guard arcs readable at a glance.
4. **Night readability:** Keep `uNightLift` (`0.5`), moonlit rim (`uNightRim = 0.55`, `#94b0c2`), lifted outlines (`0.75` toward `#94b0c2`) and pure-white eye emission intact on every new enemy mesh.
5. **Crowd-of-150 discipline:** Prefer bold 2–3 mass groupings over spindly twigs (`outlineTuning.minPartRadius = 0.12 m` drops tiny outline noise on heroes). Keep per-enemy face and trim contrasts clean so overlapping inverted-hull edges form readable rhythmic clusters instead of grey static.

---

## 7. Procedural Animation Rules (`src/game/procAnim.ts`)

All procedural pose math runs purely in presentation (`animateHero`, `poseEnemy`), writes into preallocated structs (zero per-frame heap allocations) and leaves simulation determinism, snapshots and co-op bandwidth untouched.

- **2-bone analytical hero leg IK (`sampleFootHeights`, `solveLegIK`):** Queries `HeightField.floor(x, z, upper)` beneath left and right predicted stride footfalls, smoothly drops the pelvis (up to `0.24 m`) so the downhill boot stays grounded on ramps/steps, and computes anatomical hip pitch/roll and rearward knee flexion (`kneeX >= 0`). Sheer drop-offs beyond `2.1 × maxStepOffset` (`~0.80 m`, e.g., `2.4 m` bridge ledges) clamp smoothly so a dangling boot never tears across decks.
- **Weight-scaled acceleration lean (`stepAccelLean`):** Adds damped horizontal acceleration inertia on top of velocity lean, scaled inversely by hero mass (`HERO_WEIGHT`, `0.78` Dash to `1.62` Furnace), paired with subtle counter-pitch on terrain inclines.
- **Sliding recoil (`stepRecoilKick`):** Right-hand shots combine upward barrel pitch, backward buster translation (`recoilSlide = 0.11 m`), torso counter-twist and a secondary left-hand two-handed brace when stationary or walking slowly.
- **Directional, weight-scaled flinch (`triggerHeroFlinch`, `stepFlinchHead`, `evalEnemyFlinch`):** Transforms world hit push/knockback into local `(forward, side)` axes. Heroes also scale amplitude by hit severity (`damage / maxHp`) and trail head whip behind torso impact. Enemies scale flinch amplitude inversely by `enemyWeightOf(def, scale)` (`0.55` Swarmer to `5.5` boss) and tilt smoothly along `HeightField` ramps (`enemySlopeTilt`) whenever grounded (flying/hovering gaits stay level).
