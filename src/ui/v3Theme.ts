/**
 * v3-ui lane: unified high-craft pixel-art visual system for HUD and menus.
 *
 * Rules enforced (CLAUDE.md + tests/uxpass.test.ts):
 * - Sweetie 16 palette variables only in V3_MENU_CSS (zero raw hex literals).
 * - Integer UI pixel grid (--p), crisp notched box-shadow bevel frames.
 * - Zero border-radius, zero blur(), zero gradient() in V3_MENU_CSS.
 * - All animations use steps() and respect .reduce-flash / prefers-reduced-motion.
 */

export const V3_HUD_CSS = `
/* ======================================================================
 * v3-ui HUD: couch-readable hierarchy, dark-ink contrast framing,
 * integer-scaled portrait, calm/collapse idle states, crisp RTL mirror.
 * ====================================================================== */

/* ---- Shared contrast & calm transitions (all viewports) ---- */
#hud #ingame {
  --v3-edge: 18px;
  --v3-gap: 12px;
  --v3-face: 64px;
  --v3-lv-w: 62px;
  --v3-hp-w: 248px;
  --v3-scrim: rgba(26, 28, 44, 0.90);
}

@media (min-width: 1600px) and (min-height: 900px) {
  #hud #ingame {
    --v3-edge: 24px;
    --v3-gap: 16px;
    --v3-face: 96px;
    --v3-lv-w: 76px;
    --v3-hp-w: 320px;
  }
}

/* ---- Desktop & TV layout (>= 901x501) ---- */
@media (min-width: 901px) and (min-height: 501px) {
  /* Top-edge XP bar: crisp, lean progress ribbon */
  #hud #ingame > #xpbar {
    height: calc(4 * var(--p));
    background: var(--ink);
    box-shadow: 0 var(--p) 0 0 var(--navy), 0 calc(2 * var(--p)) 0 0 var(--ink);
  }

  /* Hero Portrait: exact integer scale (64px = 2x at 720p, 96px = 3x at 1080p) */
  #hud #ingame #hudface {
    top: calc(7 * var(--p));
    left: var(--v3-edge);
    right: auto;
    width: var(--v3-face);
    height: var(--v3-face);
    --bg: var(--navy);
    --hi: var(--cyan);
    --lo: var(--ink);
  }

  /* Level Plaque: tightly paired beside portrait, bottom flush with telemetry bar */
  #hud #ingame #xpbar .lv {
    top: calc(7 * var(--p));
    left: var(--v3-edge);
    right: auto;
    width: var(--v3-lv-w);
    height: calc(18.5 * var(--p));
    --bg: var(--ink);
    --hi: var(--blue);
    --lo: var(--navy);
    --ring: var(--cyan);
    gap: 2px;
  }
  #hud #ingame.has-face #xpbar .lv {
    left: calc(var(--v3-edge) + var(--v3-face) + var(--v3-gap));
    right: auto;
    top: calc(7 * var(--p));
  }
  #hud #ingame #xpbar .lv span {
    font: calc(3.2 * var(--p))/1.1 var(--label);
    letter-spacing: 1px;
    color: var(--cyan);
  }
  #hud #ingame #xpbar .lv b {
    font: calc(11.5 * var(--p))/0.88 var(--display);
    color: var(--white);
  }
  html[lang=ar] #hud #ingame #xpbar .lv {
    gap: calc(1.5 * var(--p));
  }
  html[lang=ar] #hud #ingame #xpbar .lv span {
    font-size: calc(3.8 * var(--p));
    line-height: 1.15;
    letter-spacing: 0;
  }
  html[lang=ar] #hud #ingame #xpbar .lv b {
    line-height: 0.9;
  }

  /* Life Bar: primary focal vital with dark-ink backed couch numeral */
  #hud #ingame > #hp {
    top: calc(7 * var(--p));
    left: calc(var(--v3-edge) + var(--v3-lv-w) + var(--v3-gap));
    right: auto;
    gap: calc(3 * var(--p));
  }
  #hud #ingame.has-face > #hp {
    left: calc(var(--v3-edge) + var(--v3-face) + var(--v3-gap) + var(--v3-lv-w) + var(--v3-gap));
    right: auto;
  }
  #hud #ingame > #hp .bar {
    width: var(--v3-hp-w);
    height: calc(8 * var(--p));
    --ring: var(--night);
  }
  #hud #ingame > #hp.low .bar {
    --ring: var(--red);
  }
  #hud #ingame > #hp .num {
    padding: var(--p) calc(3 * var(--p));
    background: var(--v3-scrim);
    font: calc(7.5 * var(--p))/1 var(--display);
    letter-spacing: 1px;
    color: var(--white);
    text-shadow: none;
    white-space: nowrap;
    box-shadow:
      inset var(--p) var(--p) 0 0 var(--night),
      0 calc(-1 * var(--p)) 0 0 var(--ink),
      0 var(--p) 0 0 var(--ink),
      calc(-1 * var(--p)) 0 0 0 var(--ink),
      var(--p) 0 0 0 var(--ink),
      calc(2 * var(--p)) calc(2 * var(--p)) 0 0 rgba(26, 28, 44, 0.55);
  }
  #hud #ingame > #hp.low .num {
    color: var(--orange);
  }

  /* Run Telemetry (Kills / Gold / Gears): framed dark-ink strip directly under Life */
  #hud #ingame > #runinfo {
    top: calc(17.5 * var(--p));
    left: calc(var(--v3-edge) + var(--v3-lv-w) + var(--v3-gap));
    right: auto;
    gap: calc(4.5 * var(--p));
    align-items: center;
    padding: var(--p) calc(3.5 * var(--p)) calc(1.5 * var(--p));
    background: var(--v3-scrim);
    font: calc(5.5 * var(--p))/1 var(--font);
    letter-spacing: 1px;
    text-shadow: none;
    box-shadow:
      inset var(--p) var(--p) 0 0 var(--night),
      0 calc(-1 * var(--p)) 0 0 var(--ink),
      0 var(--p) 0 0 var(--ink),
      calc(-1 * var(--p)) 0 0 0 var(--ink),
      var(--p) 0 0 0 var(--ink),
      calc(2 * var(--p)) calc(2 * var(--p)) 0 0 rgba(26, 28, 44, 0.5);
  }
  #hud #ingame.has-face > #runinfo {
    left: calc(var(--v3-edge) + var(--v3-face) + var(--v3-gap) + var(--v3-lv-w) + var(--v3-gap));
    right: auto;
  }
  #hud #ingame > #runinfo .kills { color: var(--white); }
  #hud #ingame > #runinfo .gold { color: var(--yellow); }
  #hud #ingame > #runinfo .gears { color: var(--cyan); }
  #hud #ingame > #runinfo .pact-heat { color: var(--orange); }

  /* Stage Timer: framed arcade top-center clock plaque */
  #hud #ingame > #timer {
    top: calc(6.5 * var(--p));
    padding: var(--p) calc(5 * var(--p)) calc(2 * var(--p));
    background: var(--v3-scrim);
    min-width: calc(46 * var(--p));
    box-shadow:
      inset var(--p) var(--p) 0 0 var(--slate),
      inset calc(-1 * var(--p)) calc(-1 * var(--p)) 0 0 var(--ink),
      0 calc(-1 * var(--p)) 0 0 var(--ink),
      0 var(--p) 0 0 var(--ink),
      calc(-1 * var(--p)) 0 0 0 var(--ink),
      var(--p) 0 0 0 var(--ink),
      calc(2 * var(--p)) calc(3 * var(--p)) 0 0 rgba(26, 28, 44, 0.55);
  }
  #hud #ingame > #timer .clock {
    font-size: calc(16 * var(--p));
    line-height: 0.92;
    color: var(--white);
  }
  html[lang=ar] #hud #ingame > #timer .clock {
    font-size: calc(13.5 * var(--p));
    line-height: 1.12;
  }
  #hud #ingame > #timer .stage {
    margin-top: calc(1.2 * var(--p));
    font: calc(3.6 * var(--p))/1.15 var(--label);
    letter-spacing: 1px;
    color: var(--cyan);
    text-shadow: none;
  }
  html[lang=ar] #hud #ingame > #timer .stage {
    font-size: calc(4.5 * var(--p));
    letter-spacing: 0;
  }
  #hud #ingame > #timer.urgent {
    box-shadow:
      inset var(--p) var(--p) 0 0 var(--red),
      inset calc(-1 * var(--p)) calc(-1 * var(--p)) 0 0 var(--ink),
      0 calc(-1 * var(--p)) 0 0 var(--ink),
      0 var(--p) 0 0 var(--ink),
      calc(-1 * var(--p)) 0 0 0 var(--ink),
      var(--p) 0 0 0 var(--ink),
      0 calc(-2 * var(--p)) 0 0 var(--orange),
      0 calc(2 * var(--p)) 0 0 var(--orange),
      calc(-2 * var(--p)) 0 0 0 var(--orange),
      calc(2 * var(--p)) 0 0 0 var(--orange);
  }

  /* Pause button: crisp companion tile beside timer plaque */
  #hud #ingame > #pausebtn {
    top: calc(7.5 * var(--p));
    left: calc(50% + 31 * var(--p));
    right: auto;
    width: calc(12 * var(--p));
    height: calc(12 * var(--p));
  }

  /* Boss Bar: commanding framed dreadnought banner */
  #hud #ingame > #bossbar:not([hidden]) {
    top: calc(33 * var(--p));
    width: min(calc(168 * var(--p)), 62vw);
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    column-gap: calc(4 * var(--p));
    row-gap: calc(1.5 * var(--p));
    padding: calc(2.5 * var(--p)) calc(4 * var(--p)) calc(3 * var(--p));
    background: var(--v3-scrim);
    text-align: start;
    box-shadow:
      inset var(--p) var(--p) 0 0 var(--red),
      inset calc(-1 * var(--p)) calc(-1 * var(--p)) 0 0 var(--ink),
      0 calc(-1 * var(--p)) 0 0 var(--ink),
      0 var(--p) 0 0 var(--ink),
      calc(-1 * var(--p)) 0 0 0 var(--ink),
      var(--p) 0 0 0 var(--ink),
      0 calc(-2 * var(--p)) 0 0 var(--plum),
      0 calc(2 * var(--p)) 0 0 var(--plum),
      calc(-2 * var(--p)) 0 0 0 var(--plum),
      calc(2 * var(--p)) 0 0 0 var(--plum),
      calc(2 * var(--p)) calc(3 * var(--p)) 0 0 rgba(26, 28, 44, 0.6);
  }
  #hud #ingame > #bossbar.mini:not([hidden]) {
    width: min(calc(112 * var(--p)), 46vw);
    box-shadow:
      inset var(--p) var(--p) 0 0 var(--sky),
      inset calc(-1 * var(--p)) calc(-1 * var(--p)) 0 0 var(--ink),
      0 calc(-1 * var(--p)) 0 0 var(--ink),
      0 var(--p) 0 0 var(--ink),
      calc(-1 * var(--p)) 0 0 0 var(--ink),
      var(--p) 0 0 0 var(--ink),
      calc(2 * var(--p)) calc(3 * var(--p)) 0 0 rgba(26, 28, 44, 0.55);
  }
  #hud #ingame > #bossbar .name {
    grid-column: 1;
    grid-row: 1;
    font: calc(5 * var(--p))/1.15 var(--label);
    letter-spacing: 2px;
    color: var(--yellow);
    text-shadow: none;
  }
  #hud #ingame > #bossbar.mini .name {
    color: var(--cyan);
  }
  #hud #ingame > #bossbar .ph {
    position: static;
    grid-column: 2;
    grid-row: 1;
    padding: calc(0.5 * var(--p)) calc(2 * var(--p));
    background: var(--plum);
    font: calc(3.5 * var(--p))/1.15 var(--label);
    letter-spacing: 1px;
    color: var(--yellow);
    text-shadow: none;
    white-space: nowrap;
  }
  #hud #ingame > #bossbar .ph:empty {
    display: none;
  }
  #hud #ingame > #bossbar .bar {
    grid-column: 1 / -1;
    grid-row: 2;
    margin-top: 0;
    height: calc(7 * var(--p));
  }
  #hud #ingame > #bossbar .enrage {
    grid-column: 1 / -1;
    grid-row: 3;
    margin-top: calc(0.5 * var(--p));
  }
  #hud #ingame > #bossbar .enrage:empty {
    display: none;
  }
  html[lang=ar] #hud #ingame > #bossbar .name {
    font-size: calc(6 * var(--p));
    letter-spacing: 0;
  }
  html[lang=ar] #hud #ingame > #bossbar .ph {
    font-size: calc(4.5 * var(--p));
    letter-spacing: 0;
  }

  /* Score Plaque: top-right dark-ink arcade counter */
  #hud #ingame > #score {
    top: calc(6.5 * var(--p));
    right: var(--v3-edge);
    left: auto;
    padding: var(--p) calc(4 * var(--p)) calc(1.5 * var(--p));
    background: var(--v3-scrim);
    font-size: calc(15 * var(--p));
    line-height: 0.94;
    color: var(--yellow);
    box-shadow:
      inset var(--p) var(--p) 0 0 var(--slate),
      inset calc(-1 * var(--p)) calc(-1 * var(--p)) 0 0 var(--ink),
      0 calc(-1 * var(--p)) 0 0 var(--ink),
      0 var(--p) 0 0 var(--ink),
      calc(-1 * var(--p)) 0 0 0 var(--ink),
      var(--p) 0 0 0 var(--ink),
      calc(2 * var(--p)) calc(3 * var(--p)) 0 0 rgba(26, 28, 44, 0.55);
  }
  #hud #ingame > #combo {
    top: calc(27 * var(--p));
    right: var(--v3-edge);
    left: auto;
  }
  #hud #ingame > #combo.on {
    padding: var(--p) calc(3 * var(--p)) calc(2 * var(--p));
    background: var(--v3-scrim);
    box-shadow:
      inset var(--p) var(--p) 0 0 var(--night),
      0 calc(-1 * var(--p)) 0 0 var(--ink),
      0 var(--p) 0 0 var(--ink),
      calc(-1 * var(--p)) 0 0 0 var(--ink),
      var(--p) 0 0 0 var(--ink);
  }
  #hud #ingame > #combo .num {
    font-size: calc(3.6 * var(--p));
  }
  #hud #ingame #stylemeter .side {
    padding: var(--p) calc(2.5 * var(--p));
    background: var(--v3-scrim);
    box-shadow: 0 0 0 var(--p) var(--ink);
  }

  /* Left Goals Stack: clean, calm, auto-collapses verbose copy when idle */
  #hud #ingame > #goals {
    top: calc(28 * var(--p));
    left: var(--v3-edge);
    right: auto;
    max-width: min(calc(82 * var(--p)), 28vw);
    gap: calc(3 * var(--p));
  }
  #hud #ingame.has-face > #goals {
    top: calc(var(--v3-face) + 11 * var(--p));
  }
  #hud #ingame #goals #objective {
    min-width: calc(56 * var(--p));
    width: 100%;
    padding: calc(2 * var(--p)) calc(3 * var(--p));
    --bg: var(--v3-scrim);
    --hi: var(--slate);
    --lo: var(--ink);
  }
  #hud #ingame #goals #objective .h {
    font: calc(3.2 * var(--p))/1.2 var(--label);
    color: var(--yellow);
    text-shadow: none;
  }
  #hud #ingame #goals #objective .t {
    font: calc(6 * var(--p))/1.15 var(--font);
    color: var(--white);
    text-shadow: none;
  }
  #hud #ingame #goals #objective .s {
    font: calc(4.4 * var(--p))/1.2 var(--font);
    color: var(--mist);
    text-shadow: none;
  }
  html[lang=ar] #hud #ingame #goals #objective .h {
    font-size: calc(4 * var(--p));
    letter-spacing: 0;
  }
  html[lang=ar] #hud #ingame #goals #objective .t {
    font-size: calc(5.5 * var(--p));
    line-height: 1.45;
  }
  #hud #ingame #goals #spice > div {
    --bg: var(--v3-scrim);
    min-width: calc(52 * var(--p));
    font: calc(5.5 * var(--p))/1.15 var(--font);
    text-shadow: none;
  }
  #hud #ingame #goals[data-v3-quiet="1"] {
    opacity: 0.76;
  }
  #hud #ingame #goals[data-v3-quiet="1"] #objective .s,
  #hud #ingame #goals[data-v3-quiet="1"] #spice > div:not(.event) > i {
    display: none;
  }

  /* Bottom-Center Ability Tiles: large, couch-readable, solid dark-ink label footer
     so the rising charge fill NEVER cuts through REWIND / DASH / BOMB / ULT text! */
  #hud #ingame > #meters {
    bottom: calc(6 * var(--p));
    gap: calc(5.5 * var(--p));
  }
  #hud #ingame #meters .pip {
    width: calc(21 * var(--p));
    height: calc(21 * var(--p));
    padding: var(--p);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-end;
    position: relative;
  }
  #hud #ingame #meters .pip > kbd.prompt {
    z-index: 3;
    transform: translate(-50%, -62%);
  }
  #hud #ingame #meters .pip kbd.prompt .kc {
    padding: 2px 6px 3px;
    font: calc(3.2 * var(--p))/1.1 var(--label);
  }
  #hud #ingame #meters .pip > span {
    position: relative;
    z-index: 2;
    width: 100%;
    margin: 0;
    padding: calc(0.8 * var(--p)) 2px;
    background: var(--ink);
    font: calc(3.2 * var(--p))/1.15 var(--label);
    letter-spacing: 1px;
    color: var(--white);
    text-align: center;
    text-shadow: none;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  html[lang=ar] #hud #ingame #meters .pip > span {
    font-size: calc(3.8 * var(--p));
    letter-spacing: 0;
  }
  #hud #ingame #meters #dashpip.stamina .dash-cells {
    top: 28%;
    height: 26%;
    inset-inline: calc(2 * var(--p));
    z-index: 1;
  }
  #hud #ingame #meters #rewindpip .pg {
    position: relative;
    z-index: 2;
    margin: auto auto calc(1.5 * var(--p));
  }

  /* Bottom Corners: Loadout & Mods (framed, readable, soften subtly when idle) */
  #hud #ingame > #loadout {
    left: var(--v3-edge);
    right: auto;
    bottom: calc(6 * var(--p));
    gap: calc(3 * var(--p));
  }
  #hud #ingame > #loadout .row {
    gap: calc(3 * var(--p));
  }
  #hud #ingame > #loadout .slot {
    width: calc(15 * var(--p));
    height: calc(15 * var(--p));
  }
  #hud #ingame > #loadout .passives .slot {
    width: calc(10.5 * var(--p));
    height: calc(10.5 * var(--p));
  }
  #hud #ingame > #loadout .slot i,
  #hud #ingame > #mods .mod i {
    font-size: calc(3.2 * var(--p));
    padding: 1px 4px;
  }
  #hud #ingame > #mods {
    right: var(--v3-edge);
    left: auto;
    bottom: calc(6 * var(--p));
    gap: calc(3 * var(--p));
  }
  #hud #ingame > #mods .mod {
    width: calc(15 * var(--p));
    height: calc(15 * var(--p));
  }
  #hud #ingame > #loadout[data-v3-quiet="1"],
  #hud #ingame > #mods[data-v3-quiet="1"] {
    opacity: 0.84;
  }

  /* Compact Tactical Minimap: smaller footprint, dims when empty in solo play */
  #hud #ingame > #minimap:not([hidden]) {
    right: var(--v3-edge);
    left: auto;
    bottom: calc(25 * var(--p));
    width: calc(34 * var(--p));
    height: calc(34 * var(--p));
    --bg: rgba(26, 28, 44, 0.86);
    --hi: var(--slate);
    --lo: var(--ink);
    opacity: 0.94;
  }
  #hud #ingame > #minimap[data-v3-quiet="1"] {
    opacity: 0.36;
  }

  /* Arabic RTL Mirroring (exact parity with LTR formulas) */
  html[lang=ar] #hud #ingame #hudface {
    left: auto;
    right: var(--v3-edge);
  }
  html[lang=ar] #hud #ingame #xpbar .lv {
    left: auto;
    right: var(--v3-edge);
  }
  html[lang=ar] #hud #ingame.has-face #xpbar .lv {
    left: auto;
    right: calc(var(--v3-edge) + var(--v3-face) + var(--v3-gap));
  }
  html[lang=ar] #hud #ingame > #hp,
  html[lang=ar] #hud #ingame > #runinfo {
    left: auto;
    right: calc(var(--v3-edge) + var(--v3-lv-w) + var(--v3-gap));
  }
  html[lang=ar] #hud #ingame.has-face > #hp,
  html[lang=ar] #hud #ingame.has-face > #runinfo {
    left: auto;
    right: calc(var(--v3-edge) + var(--v3-face) + var(--v3-gap) + var(--v3-lv-w) + var(--v3-gap));
  }
  html[lang=ar] #hud #ingame > #pausebtn {
    left: auto;
    right: calc(50% + 31 * var(--p));
  }
  html[lang=ar] #hud #ingame > #score,
  html[lang=ar] #hud #ingame > #combo {
    right: auto;
    left: var(--v3-edge);
    text-align: left;
  }
  html[lang=ar] #hud #ingame > #combo .cbar {
    margin: 8px auto 0 0;
  }
  html[lang=ar] #hud #ingame > #goals {
    left: auto;
    right: var(--v3-edge);
    align-items: flex-end;
    text-align: right;
  }
  html[lang=ar] #hud #ingame > #goals > #spice {
    align-items: flex-end;
  }
  html[lang=ar] #hud #ingame > #loadout {
    left: auto;
    right: var(--v3-edge);
  }
  html[lang=ar] #hud #ingame > #mods {
    right: auto;
    left: var(--v3-edge);
  }
  html[lang=ar] #hud #ingame > #minimap:not([hidden]) {
    right: auto;
    left: var(--v3-edge);
  }
}

/* Playable-title hint chip: ink-backed so it reads crisply over grass */
#hud #cine .cn-tp {
  width: fit-content;
  max-width: calc(100vw - 32px);
  padding: var(--p) calc(3.5 * var(--p));
  background: rgba(26, 28, 44, 0.90);
  color: var(--white);
  text-shadow: none;
  box-shadow: inset var(--p) var(--p) 0 0 var(--night), 0 0 0 var(--p) var(--ink);
}
`;

export const V3_MENU_CSS = `
/* ======================================================================
 * v3-ui Menus & Key Art: unified pixel-art arcade identity across Title,
 * Play Hub, Run Setup, Level-Up, Shop, Pause, and Game Over.
 * Strict Sweetie 16 variables, --p pixel grid, zero radii/blur/gradients.
 * ====================================================================== */

/* ---- Title Screen: Heroic asymmetrical showcase over live 3D arena ---- */
#hud #scr-title.menu-home .menu-masthead {
  position: relative;
  width: fit-content;
  padding: calc(3 * var(--p)) calc(5 * var(--p)) calc(4 * var(--p));
  background: var(--ink);
  box-shadow:
    inset var(--p) var(--p) 0 0 var(--blue),
    inset calc(-1 * var(--p)) calc(-1 * var(--p)) 0 0 var(--navy),
    0 calc(-1 * var(--p)) 0 0 var(--ink),
    0 var(--p) 0 0 var(--ink),
    calc(-1 * var(--p)) 0 0 0 var(--ink),
    var(--p) 0 0 0 var(--ink),
    0 calc(2 * var(--p)) 0 0 var(--cyan),
    calc(2 * var(--p)) calc(4 * var(--p)) 0 0 var(--ink);
}
#hud #scr-title.menu-home .logo {
  font-size: calc(28 * var(--p));
  line-height: 0.92;
  gap: 0.16em;
}
#hud #scr-title.menu-home .tagline {
  margin-top: calc(5 * var(--p));
  padding: calc(1.5 * var(--p)) calc(3.5 * var(--p));
  background: var(--navy);
  color: var(--cyan);
  font: calc(3.2 * var(--p))/1.2 var(--label);
  letter-spacing: 2px;
  box-shadow:
    inset var(--p) 0 0 0 var(--yellow),
    0 calc(-1 * var(--p)) 0 0 var(--ink),
    0 var(--p) 0 0 var(--ink),
    calc(-1 * var(--p)) 0 0 0 var(--ink),
    var(--p) 0 0 0 var(--ink);
}
[lang=ar] #hud #scr-title.menu-home .tagline {
  font-size: calc(4.2 * var(--p));
  letter-spacing: 0;
}
#hud #scr-title.menu-home .menu-primary {
  padding: calc(4 * var(--p)) calc(5 * var(--p));
  padding-inline-start: calc(7 * var(--p));
  background: var(--ink);
  box-shadow:
    inset var(--p) var(--p) 0 0 var(--slate),
    inset calc(-1 * var(--p)) calc(-1 * var(--p)) 0 0 var(--night),
    0 calc(-1 * var(--p)) 0 0 var(--ink),
    0 var(--p) 0 0 var(--ink),
    calc(-1 * var(--p)) 0 0 0 var(--ink),
    var(--p) 0 0 0 var(--ink),
    calc(2 * var(--p)) calc(3 * var(--p)) 0 0 var(--ink);
}
#hud #scr-title.menu-home .menu-primary > .menu {
  gap: calc(3.5 * var(--p));
}
#hud #scr-title.menu-home .menu-primary > .menu > button {
  --bg: var(--navy);
  --hi: var(--blue);
  --lo: var(--ink);
  min-height: calc(13.5 * var(--p));
  padding: calc(2.5 * var(--p)) calc(5 * var(--p));
  font-size: calc(8.5 * var(--p));
}
#hud #scr-title.menu-home .menu-primary > .menu > button.focused {
  --bg: var(--orange);
  --hi: var(--yellow);
  --lo: var(--red);
  --ring: var(--white);
}
#hud #scr-title.menu-home .menu-primary > .menu > button.menu-play {
  --bg: var(--green);
  --hi: var(--lime);
  --lo: var(--teal);
  min-height: calc(21 * var(--p));
  padding: calc(3 * var(--p)) calc(5.5 * var(--p));
}
#hud #scr-title.menu-home .menu-primary > .menu > button.menu-play.focused {
  --bg: var(--orange);
  --hi: var(--yellow);
  --lo: var(--red);
  --ring: var(--yellow);
}
#hud #scr-title.menu-home .menu-play b {
  font-size: calc(14 * var(--p));
}
#hud #scr-title.menu-home .menu-play small {
  font-size: calc(4.8 * var(--p));
  color: var(--white);
}
[lang=ar] #hud #scr-title.menu-home .menu-play b {
  font-size: calc(10 * var(--p));
}
[lang=ar] #hud #scr-title.menu-home .menu-primary > .menu > button {
  font-size: calc(7 * var(--p));
}

/* Title Collector Key Art Plaque */
#hud #scr-title.menu-home .v3-title-art {
  margin: 0;
  --bg: var(--ink);
  --hi: var(--yellow);
  --lo: var(--orange);
  --ring: var(--ink);
  padding: calc(2.5 * var(--p));
  pointer-events: none;
  animation: v3-art-in 0.3s steps(4) both;
}
#hud #scr-title.menu-home .v3-title-art .v3-art-frame {
  background: var(--night);
  box-shadow: 0 0 0 var(--p) var(--ink);
  overflow: hidden;
  line-height: 0;
}
#hud #scr-title.menu-home .v3-title-art img {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 4 / 3;
  object-fit: cover;
}
@keyframes v3-art-in {
  from { transform: translateY(calc(4 * var(--p))); opacity: 0; }
}
.reduce-flash #hud #scr-title.menu-home .v3-title-art { animation: none; }
@media (prefers-reduced-motion: reduce) { #hud #scr-title.menu-home .v3-title-art { animation: none; } }

/* Title Footer & Credits: solid dark-ink strips so copy never fades into bright grass */
#hud #scr-title.menu-home .menu-footer {
  width: fit-content;
  padding: calc(2 * var(--p)) calc(4 * var(--p));
  background: var(--ink);
  color: var(--white);
  font: calc(4.2 * var(--p))/1.2 var(--label);
  box-shadow:
    inset var(--p) var(--p) 0 0 var(--night),
    0 0 0 var(--p) var(--ink);
}
[lang=ar] #hud #scr-title.menu-home .menu-footer {
  font-size: calc(4.6 * var(--p));
}
#hud #scr-title.menu-home > .credits {
  width: fit-content;
  max-width: 72%;
  padding: calc(1.5 * var(--p)) calc(3 * var(--p));
  background: var(--ink);
  color: var(--mist);
  opacity: 1;
  font-size: calc(2.6 * var(--p));
  line-height: 1.5;
  box-shadow: 0 0 0 var(--p) var(--night);
}
#hud #scr-title.menu-home > .version {
  width: fit-content;
  direction: ltr;
  unicode-bidi: isolate;
  padding: var(--p) calc(2.5 * var(--p));
  background: var(--ink);
  color: var(--cyan);
  box-shadow: 0 0 0 var(--p) var(--night);
}
[lang=ar] #hud #scr-title.menu-home > .version {
  right: auto;
  left: calc(5 * var(--p));
}

/* Desktop Title Grid: Left Command Wing | Open Live 3D Center | Right Key Art Wing */
@media (min-width: 1000px) and (min-height: 600px) {
  #hud #scr-title.menu-home:not([hidden]) {
    display: grid;
    grid-template-columns: minmax(0, calc(114 * var(--p))) 1fr minmax(0, clamp(300px, 30vw, 500px));
    grid-template-rows: auto auto auto auto;
    align-content: center;
    align-items: center;
    row-gap: calc(5 * var(--p));
    column-gap: calc(6 * var(--p));
    padding: calc(7 * var(--p)) clamp(calc(8 * var(--p)), 5vw, calc(24 * var(--p)));
  }
  #hud #scr-title.menu-home .menu-masthead {
    grid-column: 1 / 3;
    grid-row: 1;
    justify-self: start;
  }
  #hud #scr-title.menu-home .menu-home-body {
    display: contents;
  }
  #hud #scr-title.menu-home .menu-primary {
    grid-column: 1;
    grid-row: 2;
    width: 100%;
    align-self: start;
  }
  #hud #scr-title.menu-home .v3-title-art {
    grid-column: 3;
    grid-row: 1 / 4;
    width: 100%;
    justify-self: end;
    align-self: center;
  }
  #hud #scr-title.menu-home .menu-footer {
    grid-column: 1 / 3;
    grid-row: 3;
    justify-self: start;
  }
  #hud #scr-title.menu-home > .credits {
    grid-column: 1 / 3;
    grid-row: 4;
    justify-self: start;
    max-width: 100%;
  }
}
@media (min-width: 1000px) and (max-height: 820px) {
  #hud #scr-title.menu-home:not([hidden]) {
    row-gap: calc(3.5 * var(--p));
    padding-block: calc(4 * var(--p));
  }
  #hud #scr-title.menu-home .logo {
    font-size: calc(24 * var(--p));
  }
  #hud #scr-title.menu-home .tagline {
    margin-top: calc(3 * var(--p));
  }
  #hud #scr-title.menu-home .menu-primary {
    padding: calc(3 * var(--p));
  }
  #hud #scr-title.menu-home .menu-primary > .menu {
    gap: calc(2.5 * var(--p));
  }
  #hud #scr-title.menu-home .menu-primary > .menu > button.menu-play {
    min-height: calc(17 * var(--p));
  }
}
@media (max-width: 999px), (max-height: 599px) {
  #hud #scr-title.menu-home .v3-title-art {
    display: none;
  }
}

/* ---- Play Hub (#scr-play): Hero Key Art Card + Mode Key Art Showcase ---- */
#hud #scr-play .run-layout {
  width: min(94%, calc(316 * var(--p)));
  grid-template-columns: minmax(0, 1.9fr) minmax(0, 3.1fr);
  gap: calc(6 * var(--p));
  align-items: stretch;
}
#hud #scr-play .run-card,
#hud #scr-play .run-list {
  --bg: var(--ink);
  --hi: var(--blue);
  --lo: var(--night);
  --ring: var(--ink);
  padding: calc(5 * var(--p));
  display: flex;
  flex-direction: column;
}
#hud #scr-play .run-card h2,
#hud #scr-play .run-list h2 {
  display: flex;
  align-items: center;
  gap: calc(2 * var(--p));
  padding-bottom: calc(2 * var(--p));
  margin-bottom: calc(3 * var(--p));
  border-bottom: var(--p) solid var(--night);
  color: var(--cyan);
}
#hud #scr-play .v3-run-hero {
  display: grid;
  grid-template-columns: calc(28 * var(--p)) minmax(0, 1fr);
  gap: calc(4 * var(--p));
  align-items: center;
  margin-bottom: calc(4 * var(--p));
  padding: calc(2.5 * var(--p));
  background: var(--night);
  box-shadow:
    inset var(--p) var(--p) 0 0 var(--slate),
    0 0 0 var(--p) var(--ink);
}
#hud #scr-play .v3-run-hero .v3-hero-art {
  display: block;
  width: calc(28 * var(--p));
  height: calc(28 * var(--p));
  object-fit: cover;
  background: var(--ink);
  box-shadow: 0 0 0 var(--p) var(--ink), 0 0 0 calc(2 * var(--p)) var(--cyan);
}
#hud #scr-play .v3-run-hero .run-summary {
  margin: 0;
  font: calc(6.5 * var(--p))/1.25 var(--font);
  color: var(--white);
}
[lang=ar] #hud #scr-play .v3-run-hero .run-summary {
  font-size: calc(5.5 * var(--p));
  line-height: 1.6;
}
#hud #scr-play .run-card > .continue {
  --bg: var(--green);
  --hi: var(--lime);
  --lo: var(--teal);
  font-size: calc(11 * var(--p));
  min-height: calc(17 * var(--p));
  text-align: center;
}
#hud #scr-play .run-card > .continue.focused {
  --bg: var(--orange);
  --hi: var(--yellow);
  --lo: var(--red);
  --ring: var(--yellow);
}
#hud #scr-play .v3-mode-showcase {
  margin-bottom: calc(3 * var(--p));
  background: var(--night);
  padding: calc(1.5 * var(--p));
  box-shadow:
    inset var(--p) var(--p) 0 0 var(--cyan),
    0 0 0 var(--p) var(--ink);
  line-height: 0;
}
#hud #scr-play .v3-mode-showcase .v3-mode-banner {
  display: block;
  width: 100%;
  height: calc(40 * var(--p));
  object-fit: cover;
}
#hud #scr-play .run-modes {
  display: flex;
  flex-direction: column;
  gap: calc(2.5 * var(--p));
  max-height: 44vh;
  padding: calc(1.5 * var(--p));
}
#hud #scr-play .run-modes > button {
  flex: 0 0 auto;
  --bg: var(--night);
  --hi: var(--slate);
  --lo: var(--ink);
  display: grid;
  grid-template-columns: calc(18 * var(--p)) minmax(0, 1fr);
  align-items: center;
  column-gap: calc(3.5 * var(--p));
  row-gap: var(--p);
  padding: calc(2 * var(--p)) calc(3.5 * var(--p));
}
#hud #scr-play .run-modes button .v3-mode-thumb {
  grid-row: 1 / 3;
  grid-column: 1;
  display: block;
  width: calc(18 * var(--p));
  height: calc(10.5 * var(--p));
  object-fit: cover;
  background: var(--ink);
  box-shadow: 0 0 0 var(--p) var(--ink);
}
#hud #scr-play .run-modes button b {
  grid-column: 2;
  font: calc(7.5 * var(--p))/1.1 var(--display);
  color: var(--white);
}
#hud #scr-play .run-modes button small {
  grid-column: 2;
  font: calc(5 * var(--p))/1.2 var(--font);
  color: var(--mist);
}
#hud #scr-play .run-modes button[aria-pressed=true] {
  --bg: var(--navy);
  --hi: var(--cyan);
  --lo: var(--ink);
  border-inline-start: calc(2 * var(--p)) solid var(--yellow);
}
#hud #scr-play .run-modes button[aria-pressed=true] b {
  color: var(--yellow);
}
#hud #scr-play .run-modes button[aria-pressed=true] small {
  color: var(--white);
}
#hud #scr-play .run-modes button.focused {
  --bg: var(--orange);
  --hi: var(--yellow);
  --lo: var(--red);
  --ring: var(--white);
}
#hud #scr-play .run-modes button.focused :is(b, small) {
  color: var(--white);
}
@media (min-width: 1000px) and (max-height: 820px) {
  #hud #scr-play { gap: calc(3 * var(--p)); padding-block: calc(3 * var(--p)); }
  #hud #scr-play .v3-mode-showcase .v3-mode-banner { height: calc(32 * var(--p)); }
  #hud #scr-play .v3-run-hero { grid-template-columns: calc(22 * var(--p)) minmax(0, 1fr); margin-bottom: calc(3 * var(--p)); }
  #hud #scr-play .v3-run-hero .v3-hero-art { width: calc(22 * var(--p)); height: calc(22 * var(--p)); }
  #hud #scr-play .run-modes { max-height: 36vh; }
}
@media (max-height: 550px) {
  #hud #scr-play .v3-mode-showcase { display: none; }
}

/* ---- Run Setup (#scr-modes): Hero Spotlight Portrait + Roster Thumbnails ---- */
#hud #scr-modes .setup-layout {
  width: min(calc(375 * var(--p)), 95%);
  gap: calc(5 * var(--p));
}
#hud #scr-modes .setup-main,
#hud #scr-modes .setup-side {
  --bg: var(--ink);
  --hi: var(--blue);
  --lo: var(--night);
  --ring: var(--ink);
  padding: calc(4.5 * var(--p));
}
#hud #scr-modes .v3-hero-spotlight {
  display: grid;
  grid-template-columns: calc(24 * var(--p)) minmax(0, 1fr);
  gap: calc(3.5 * var(--p));
  align-items: center;
  padding: calc(2.5 * var(--p));
  background: var(--night);
  box-shadow:
    inset var(--p) var(--p) 0 0 var(--slate),
    0 0 0 var(--p) var(--ink);
}
#hud #scr-modes .v3-hero-spotlight .v3-hero-art {
  display: block;
  width: calc(24 * var(--p));
  height: calc(24 * var(--p));
  object-fit: cover;
  background: var(--ink);
  box-shadow: 0 0 0 var(--p) var(--ink), 0 0 0 calc(2 * var(--p)) var(--yellow);
}
#hud #scr-modes .v3-hero-spotlight .v3-hero-meta {
  display: grid;
  gap: var(--p);
  min-width: 0;
}
#hud #scr-modes .v3-hero-spotlight .v3-hero-name {
  font: calc(8 * var(--p))/1 var(--display);
  color: var(--yellow);
}
#hud #scr-modes .v3-hero-spotlight .hero-note {
  font: calc(5 * var(--p))/1.25 var(--font);
  color: var(--white);
  margin: 0;
  text-align: start;
}
[lang=ar] #hud #scr-modes .v3-hero-spotlight .v3-hero-name {
  font-size: calc(6.5 * var(--p));
  line-height: 1.3;
}
[lang=ar] #hud #scr-modes .v3-hero-spotlight .hero-note {
  font-size: calc(4.6 * var(--p));
  line-height: 1.5;
}
#hud #scr-modes .hero-row button {
  display: inline-flex;
  align-items: center;
  gap: calc(2 * var(--p));
  padding: calc(1.5 * var(--p)) calc(3 * var(--p));
  --bg: var(--night);
  --hi: var(--slate);
  --lo: var(--ink);
}
#hud #scr-modes .hero-row button .v3-hero-thumb {
  display: block;
  width: calc(7 * var(--p));
  height: calc(7 * var(--p));
  object-fit: cover;
  box-shadow: 0 0 0 var(--p) var(--ink);
  flex: none;
}
#hud #scr-modes .hero-row button.on,
#hud #scr-modes .diff-row button.on {
  --bg: var(--navy);
  --hi: var(--cyan);
  --lo: var(--ink);
  --ring: var(--yellow);
  color: var(--yellow);
}
#hud #scr-modes .hero-row button.focused,
#hud #scr-modes .diff-row button.focused {
  --bg: var(--orange);
  --hi: var(--yellow);
  --lo: var(--red);
  --ring: var(--white);
  color: var(--white);
}
#hud #scr-modes [data-act=play] {
  --bg: var(--green);
  --hi: var(--lime);
  --lo: var(--teal);
  min-width: calc(56 * var(--p));
}
#hud #scr-modes [data-act=play].focused {
  --bg: var(--orange);
  --hi: var(--yellow);
  --lo: var(--red);
  --ring: var(--yellow);
}
@media (min-width: 1000px) and (max-height: 820px) {
  #hud #scr-modes .setup-main,
  #hud #scr-modes .setup-side {
    padding: calc(3 * var(--p));
    gap: calc(2 * var(--p));
  }
  #hud #scr-modes .v3-hero-spotlight {
    grid-template-columns: calc(18 * var(--p)) minmax(0, 1fr);
    padding: calc(2 * var(--p));
  }
  #hud #scr-modes .v3-hero-spotlight .v3-hero-art {
    width: calc(18 * var(--p));
    height: calc(18 * var(--p));
  }
  #hud #scr-modes .hero-row {
    flex-wrap: wrap;
  }
  #hud #scr-modes .hero-row button .v3-hero-thumb {
    width: calc(6 * var(--p));
    height: calc(6 * var(--p));
  }
}

/* ---- Level-Up Screen (#scr-levelup): Zero ribbon/keycap collisions, full descriptions ---- */
#hud #scr-levelup .cards {
  gap: calc(9 * var(--p));
  align-items: stretch;
}
#hud #scr-levelup button.card {
  padding: 0 calc(4 * var(--p)) calc(4 * var(--p));
  gap: calc(2.5 * var(--p));
}
/* Pull NEW ribbon & number keycap inside card top corners so adjacent cards NEVER collide */
#hud #scr-levelup .card .key {
  top: calc(-3 * var(--p));
  left: auto;
  inset-inline-start: calc(2 * var(--p));
  width: calc(8 * var(--p));
  height: calc(8 * var(--p));
  font: calc(6 * var(--p))/1 var(--display);
  --bg: var(--ink);
  --hi: var(--blue);
  --lo: var(--ink);
  --ring: var(--white);
}
#hud #scr-levelup .card .ribbon {
  top: calc(-3 * var(--p));
  right: auto;
  inset-inline-end: calc(2 * var(--p));
  padding: calc(1 * var(--p)) calc(2.5 * var(--p));
  font: calc(3.2 * var(--p))/1.1 var(--label);
}
[lang=ar] #hud #scr-levelup .card .ribbon {
  font-size: calc(4 * var(--p));
}
/* Replace 1-line ellipsis clipping with crisp balanced 3-line wrap */
#hud #scr-levelup .card > .desc {
  white-space: normal;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
  text-wrap: balance;
  font-size: calc(5.8 * var(--p));
  line-height: 1.25;
}
[lang=ar] #hud #scr-levelup .card > .desc {
  font-size: calc(4.8 * var(--p));
  line-height: 1.5;
}
#hud #scr-levelup .card .name {
  font-size: calc(7.8 * var(--p));
  line-height: 1.1;
}
[lang=ar] #hud #scr-levelup .card .name {
  font-size: calc(6 * var(--p));
  line-height: 1.35;
}
#hud #scr-levelup .reroll-row {
  padding: calc(2.5 * var(--p)) calc(4 * var(--p));
  background: var(--ink);
  box-shadow:
    inset var(--p) var(--p) 0 0 var(--night),
    0 0 0 var(--p) var(--ink);
  align-items: center;
}
#hud #scr-levelup .build {
  padding: calc(2 * var(--p)) calc(4 * var(--p));
  background: var(--ink);
  box-shadow: 0 0 0 var(--p) var(--night);
}
@media (min-width: 1000px) and (max-height: 820px) {
  #hud #scr-levelup .cards {
    gap: calc(7 * var(--p));
  }
  #hud #scr-levelup .card > .desc {
    font-size: calc(5.4 * var(--p));
    -webkit-line-clamp: 3;
  }
}

/* ---- Shop Screen (#scr-shop): Fix .owned-mod overlap + unified merchant craft ---- */
#hud #scr-shop .shop-top {
  padding: calc(2 * var(--p)) calc(5 * var(--p));
  background: var(--ink);
  align-items: center;
  gap: calc(6 * var(--p));
  box-shadow:
    inset var(--p) var(--p) 0 0 var(--slate),
    inset calc(-1 * var(--p)) calc(-1 * var(--p)) 0 0 var(--night),
    0 0 0 var(--p) var(--ink);
}
#hud #scr-shop .shop-offers {
  gap: calc(6 * var(--p));
}
#hud #scr-shop .mod-preview {
  --bg: var(--ink);
  --hi: var(--blue);
  --lo: var(--night);
  padding: calc(2 * var(--p)) calc(4 * var(--p));
}
/* CRITICAL FIX: Never absolute-position .owned-mod > .ctrl over the UPGRADE button!
   Compact 2-col header (icon beside name) keeps all 5 owned Mods above the fold on 720p & 1080p. */
@media (min-width: 1000px) and (max-height: 1200px) {
  #hud #scr-shop .owned-mods {
    align-items: stretch;
  }
  #hud #scr-shop .owned-mod {
    padding: calc(1.5 * var(--p));
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    align-content: start;
    column-gap: calc(2 * var(--p));
    row-gap: calc(1.2 * var(--p));
    --bg: var(--ink);
    --hi: var(--slate);
    --lo: var(--night);
  }
  #hud #scr-shop .owned-mod > * {
    grid-column: 1 / -1;
  }
  #hud #scr-shop .owned-mod > .slot-no {
    grid-column: auto;
  }
  #hud #scr-shop .owned-mod > .icon {
    grid-column: 1;
    width: calc(7.5 * var(--p));
    height: calc(7.5 * var(--p));
    margin-left: calc(3 * var(--p));
  }
  #hud #scr-shop .owned-mod > .name {
    grid-column: 2;
    text-align: start;
    font-size: calc(4.8 * var(--p));
    line-height: 1.15;
  }
  [lang=ar] #hud #scr-shop .owned-mod > .name {
    text-align: right;
  }
  #hud #scr-shop .owned-mod > .desc,
  #hud #scr-shop .owned-mod > .mod-next {
    text-align: start;
    font-size: calc(3.6 * var(--p));
    line-height: 1.18;
    -webkit-line-clamp: 2;
  }
  #hud #scr-shop .owned-mod > .readout {
    text-align: start;
  }
  #hud #scr-shop .owned-mod > button.mod-up {
    width: 100%;
    min-height: 0;
    padding: calc(1 * var(--p)) calc(2 * var(--p));
    font-size: calc(4.2 * var(--p));
    line-height: 1.15;
  }
  #hud #scr-shop .owned-mod > .ctrl {
    position: static;
    margin-top: var(--p);
    padding-top: var(--p);
    border-top: var(--p) solid var(--night);
    justify-content: center;
    gap: calc(1.5 * var(--p));
  }
  #hud #scr-shop .owned-mod > .ctrl button {
    min-height: 0;
    padding: var(--p) calc(2 * var(--p));
    font-size: calc(4 * var(--p));
    line-height: 1.15;
  }
  [lang=ar] #hud #scr-shop .owned-mod > .name {
    font-size: calc(4.5 * var(--p));
    line-height: 1.25;
  }
  [lang=ar] #hud #scr-shop .owned-mod > :is(.desc, .mod-next) {
    font-size: calc(3.6 * var(--p));
    line-height: 1.3;
  }
}
@media (min-width: 1000px) and (max-height: 820px) {
  #hud #scr-shop .owned-mod {
    padding: calc(1.2 * var(--p));
    row-gap: var(--p);
  }
  #hud #scr-shop .owned-mod > .icon {
    width: calc(7 * var(--p));
    height: calc(7 * var(--p));
  }
  #hud #scr-shop .owned-mod > .desc {
    -webkit-line-clamp: 1;
  }
  #hud #scr-shop .owned-mod > .mod-next {
    -webkit-line-clamp: 1;
  }
}

/* ---- Pause Screen (#scr-pause): Framed Pixel Command Chassis ---- */
#hud #scr-pause > h1 {
  padding: calc(2 * var(--p)) calc(7 * var(--p));
  background: var(--ink);
  box-shadow:
    inset var(--p) var(--p) 0 0 var(--blue),
    0 calc(-1 * var(--p)) 0 0 var(--ink),
    0 var(--p) 0 0 var(--ink),
    calc(-1 * var(--p)) 0 0 0 var(--ink),
    var(--p) 0 0 0 var(--ink),
    0 calc(2 * var(--p)) 0 0 var(--cyan);
}
#hud #scr-pause > .menu {
  min-width: min(calc(92 * var(--p)), 90vw);
  padding: calc(5 * var(--p));
  background: var(--ink);
  gap: calc(3.5 * var(--p));
  box-shadow:
    inset var(--p) var(--p) 0 0 var(--slate),
    inset calc(-1 * var(--p)) calc(-1 * var(--p)) 0 0 var(--night),
    0 calc(-1 * var(--p)) 0 0 var(--ink),
    0 var(--p) 0 0 var(--ink),
    calc(-1 * var(--p)) 0 0 0 var(--ink),
    var(--p) 0 0 0 var(--ink),
    calc(2 * var(--p)) calc(3 * var(--p)) 0 0 var(--ink);
}
#hud #scr-pause > .menu > button {
  --bg: var(--navy);
  --hi: var(--blue);
  --lo: var(--ink);
  text-align: center;
}
#hud #scr-pause > .menu > button[data-act=resume] {
  --bg: var(--green);
  --hi: var(--lime);
  --lo: var(--teal);
}
#hud #scr-pause > .menu > button[data-act=quit] {
  --bg: var(--plum);
  --hi: var(--red);
  --lo: var(--ink);
}
#hud #scr-pause > .menu > button.focused {
  --bg: var(--orange);
  --hi: var(--yellow);
  --lo: var(--red);
  --ring: var(--white);
}
#hud #scr-pause .build,
#hud #scr-pause .pause-info {
  padding: calc(3 * var(--p)) calc(4 * var(--p));
  background: var(--ink);
  box-shadow:
    inset var(--p) var(--p) 0 0 var(--night),
    0 0 0 var(--p) var(--ink);
}
#hud #scr-pause .build:empty,
#hud #scr-pause .pause-info:empty {
  display: none;
}

/* ---- Game Over Screen (#scr-gameover): Bold Arcade Results Board ---- */
#hud #scr-gameover > h1.ko {
  padding: calc(1.5 * var(--p)) calc(8 * var(--p)) calc(2.5 * var(--p));
  background: var(--ink);
  box-shadow:
    inset var(--p) var(--p) 0 0 var(--red),
    0 calc(-1 * var(--p)) 0 0 var(--ink),
    0 var(--p) 0 0 var(--ink),
    calc(-1 * var(--p)) 0 0 0 var(--ink),
    var(--p) 0 0 0 var(--ink),
    0 calc(2 * var(--p)) 0 0 var(--orange);
}
#hud #scr-gameover > .menu.row > button[data-act=retry] {
  --bg: var(--green);
  --hi: var(--lime);
  --lo: var(--teal);
  min-width: calc(48 * var(--p));
}
#hud #scr-gameover > .menu.row > button[data-act=retry].focused {
  --bg: var(--orange);
  --hi: var(--yellow);
  --lo: var(--red);
  --ring: var(--yellow);
}
#hud #scr-gameover .summary,
#hud #scr-gameover .dmg-table,
#hud #scr-gameover .hiscores,
#hud #scr-gameover .death-panel,
#hud #scr-gameover .ob-recap {
  --bg: var(--ink);
  --hi: var(--blue);
  --lo: var(--night);
}
`;
