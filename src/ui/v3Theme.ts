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
/* Both are fixed siblings. Keep aim and the charge gauge behind keycaps. */
#reticle { z-index: 0; }
#hud .dmg:not(.dmg-score) {
  font: clamp(10 * var(--p), 4.2vh, 13 * var(--p))/1 var(--display);
  -webkit-text-stroke: .145em var(--ink);
  paint-order: stroke fill;
  text-shadow: 0 .085em var(--ink);
  text-decoration: none;
}
#hud .dmg.dmg-crit { color: var(--yellow); text-shadow: 0 .08em var(--red), 0 .13em var(--ink); }
#hud .dmg.dmg-shock { color: var(--cyan); }

#hud {
  z-index: 1;
  --v3-type: calc(var(--p) * var(--text-scale, 1));
}
#hud #ingame {
  --v3-edge: calc(6 * var(--p));
  --v3-gap: calc(4 * var(--p));
  --v3-face: calc(64 / 3 * var(--p));
  --v3-lv-w: calc(20 * var(--p));
  --v3-hp-w: calc(80 * var(--p));
  --v3-scrim: color-mix(in srgb, var(--ink) 93%, transparent);
  --v3-clock: calc(29 * var(--v3-type));
  --v3-life-start: calc(var(--v3-edge) + var(--v3-lv-w) + var(--v3-gap));
}
#hud #ingame.has-face {
  --v3-life-start: calc(var(--v3-edge) + var(--v3-face) + 2 * var(--v3-gap) + var(--v3-lv-w));
}
@media (min-width: 1600px) and (min-height: 900px) {
  #hud #ingame { --v3-face: calc(24 * var(--p)); }
}

/* Onboarding holds its countdown during the boss entrance.
   After the reveal the dock keeps it on the right, outside the boss approach. */
#hud.cinematic > #ob-tip, #hud:has(#bossintro:not([hidden])) > #ob-tip { display: none; }
#hud:not(.menu-open) > #ob-tip {
  left: auto; right: calc(6 * var(--p));
  top: calc(30 * var(--p));
  width: min(calc(94 * var(--p) / var(--hf, 1)), 28%);
  overflow-wrap: anywhere;
}
[lang=ar] #hud:not(.menu-open) > #ob-tip {
  right: auto;
  left: calc(6 * var(--p));
}
#hud:not(.menu-open) #ob-tip p { font: calc(6.25 * var(--v3-type))/1.2 var(--font); }
[lang=ar] #hud:not(.menu-open) #ob-tip p { line-height: 1.55; }
#hud #ingame #objective > :is(.challenge, .done) {
  grid-column: 1 / -1;
  padding-block-start: calc(1.5 * var(--p));
  margin-block-start: calc(2 * var(--p));
  border-block-start: var(--p) solid var(--slate);
  background: none; box-shadow: none;
  font: calc(6 * var(--v3-type))/1.12 var(--font);
  text-shadow: none;
  color: var(--yellow);
}
#hud #ingame #objective > .done { color: var(--lime); }

/* Short screens use the same outer lane even before the first dock measurement. */
@media (max-width: 900px), (max-height: 500px) {
  #hud #ingame > #toast, #hud #ingame > #bossbar:not([hidden]) ~ #toast {
    top: 22%;
    inset-inline: auto 3%;
    max-width: 28%;
    transform: none;
    white-space: normal;
    overflow-wrap: anywhere;
    animation: none;
  }
}

/* ---- Desktop & TV layout (>= 901x501) ---- */
@media (min-width: 901px) and (min-height: 501px) {
  /* When both accessibility controls are above 100%, temper only
     the extra panel zoom. Text still grows at every step. Resolve on
     :root so the inherited value uses the original preference. */
  :root {
    --combat-zoom: calc(var(--ui) - max(0, var(--ui) - 1) * (var(--text-scale, 1) - 1) * 1.2);
  }
  #hud:not(.menu-open) { --ui: var(--combat-zoom); }
  /* Edge arrows use unzoomed world coordinates. Keep the distance
     below the arrow clear of the meter keycaps at every panel scale. */
  #hud #ingame {
    --pointer-floor: calc(100vh - (26 * var(--p) + 10 * var(--v3-type)) * var(--ui) - 15 * var(--v3-type));
    --pointer-ceiling: calc((13 * var(--p) + 24 * var(--v3-type)) * var(--ui) + 3 * var(--p));
  }
  #hud #ingame :is(#objptr, #wevptr) .m {
    left: 0;
    top: calc(3.5 * var(--p));
    transform: translateX(-50%);
    width: max-content;
    padding: var(--p) calc(2 * var(--p));
    background: var(--ink);
    text-shadow: none;
  }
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
    height: calc(19 * var(--v3-type));
    --bg: var(--ink);
    --hi: var(--blue);
    --lo: var(--navy);
    --ring: var(--cyan);
    gap: calc(0.5 * var(--p));
  }
  #hud #ingame.has-face #xpbar .lv {
    left: calc(var(--v3-edge) + var(--v3-face) + var(--v3-gap));
    right: auto;
    top: calc(7 * var(--p));
  }
  #hud #ingame #xpbar .lv span {
    font: calc(4 * var(--v3-type))/1.1 var(--label);
    letter-spacing: calc(0.25 * var(--p));
    color: var(--cyan);
  }
  #hud #ingame #xpbar .lv b {
    font: calc(11.5 * var(--v3-type))/0.88 var(--display);
    color: var(--white);
  }
  html[lang=ar] #hud #ingame #xpbar .lv {
    gap: calc(1.5 * var(--p));
  }
  html[lang=ar] #hud #ingame #xpbar .lv span {
    font-size: calc(3.8 * var(--v3-type));
    line-height: 1.15;
    letter-spacing: 0;
  }
  html[lang=ar] #hud #ingame #xpbar .lv b {
    line-height: 0.9;
  }

  /* Life Bar: primary focal vital with dark-ink backed couch numeral */
  /* Percentages refer to the zoomed containing block. The number keeps
     its intrinsic width and only the green track gives way to the clock. */
  #hud #ingame > :is(#hp, #runinfo) {
    max-width: calc(50% - var(--v3-clock) - var(--v3-life-start) - 3 * var(--p));
  }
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
    min-width: calc(6 * var(--p));
    height: calc(8 * var(--p));
    --ring: var(--night);
  }
  #hud #ingame > #hp.low .bar {
    --ring: var(--red);
  }
  #hud #ingame > #hp .num {
    padding: var(--p) calc(3 * var(--p));
    background: var(--v3-scrim);
    font: calc(7.5 * var(--v3-type))/1 var(--display);
    letter-spacing: calc(0.25 * var(--p));
    color: var(--white);
    text-shadow: none;
    white-space: nowrap;
    box-shadow:
      inset var(--p) var(--p) 0 0 var(--night),
      0 calc(-1 * var(--p)) 0 0 var(--ink),
      0 var(--p) 0 0 var(--ink),
      calc(-1 * var(--p)) 0 0 0 var(--ink),
      var(--p) 0 0 0 var(--ink),
      calc(2 * var(--p)) calc(2 * var(--p)) 0 0 color-mix(in srgb, var(--ink) 55%, transparent);
  }
  html[lang=ar] #hud #ingame > #hp .num { font-family: var(--logo); }
  #hud #ingame > #hp.low .num {
    color: var(--orange);
  }

  /* Run Telemetry (Kills / Gold / Gears): framed dark-ink strip directly under Life */
  #hud #ingame > #runinfo {
    top: calc(9.5 * var(--p) + 8.5 * var(--v3-type));
    flex-wrap: wrap;
    left: calc(var(--v3-edge) + var(--v3-lv-w) + var(--v3-gap));
    right: auto;
    gap: var(--p) calc(4.5 * var(--p));
    align-items: center;
    padding: var(--p) calc(3.5 * var(--p)) calc(1.5 * var(--p));
    background: var(--v3-scrim);
    font: calc(6.5 * var(--v3-type))/1 var(--font);
    letter-spacing: calc(0.25 * var(--p));
    text-shadow: none;
    box-shadow:
      inset var(--p) var(--p) 0 0 var(--night),
      0 calc(-1 * var(--p)) 0 0 var(--ink),
      0 var(--p) 0 0 var(--ink),
      calc(-1 * var(--p)) 0 0 0 var(--ink),
      var(--p) 0 0 0 var(--ink),
      calc(2 * var(--p)) calc(2 * var(--p)) 0 0 color-mix(in srgb, var(--ink) 50%, transparent);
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
    min-width: calc(46 * var(--v3-type));
    max-width: calc(2 * var(--v3-clock));
    overflow-wrap: anywhere;
    box-shadow:
      inset var(--p) var(--p) 0 0 var(--slate),
      inset calc(-1 * var(--p)) calc(-1 * var(--p)) 0 0 var(--ink),
      0 calc(-1 * var(--p)) 0 0 var(--ink),
      0 var(--p) 0 0 var(--ink),
      calc(-1 * var(--p)) 0 0 0 var(--ink),
      var(--p) 0 0 0 var(--ink),
      calc(2 * var(--p)) calc(3 * var(--p)) 0 0 color-mix(in srgb, var(--ink) 55%, transparent);
  }
  #hud #ingame > #timer .clock {
    white-space: nowrap;
    font-size: calc(16 * var(--v3-type));
    line-height: 0.92;
    color: var(--white);
  }
  html[lang=ar] #hud #ingame > #timer .clock {
    font-size: calc(13.5 * var(--v3-type));
    line-height: 1.12;
  }
  #hud #ingame > #timer .stage {
    margin-top: calc(1.2 * var(--p));
    font: calc(4.75 * var(--v3-type))/1.15 var(--label);
    letter-spacing: calc(0.25 * var(--p));
    color: var(--meta-accent, var(--cyan));
    text-shadow: none;
  }
  html[lang=ar] #hud #ingame > #timer .stage {
    font-size: calc(4.5 * var(--v3-type));
    letter-spacing: 0;
  }
  #hud #ingame > #timer.urgent .clock { color: var(--orange); }
  #hud #ingame > #timer.urgent .stage { color: var(--yellow); }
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
    left: calc(50% + var(--v3-clock) + 3 * var(--p));
    right: auto;
    width: calc(12 * var(--p));
    height: calc(12 * var(--p));
  }

  /* Boss Bar: commanding framed dreadnought banner */
  #hud #ingame > #bossbar:not([hidden]) {
    top: calc(12 * var(--p) + 23 * var(--v3-type));
    width: min(calc(168 * var(--p)), 46%);
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    column-gap: calc(4 * var(--p));
    row-gap: var(--p);
    padding: calc(2 * var(--p)) calc(4 * var(--p));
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
      calc(2 * var(--p)) calc(3 * var(--p)) 0 0 color-mix(in srgb, var(--ink) 60%, transparent);
  }
  #hud #ingame > #toast,
  #hud #ingame > #bossbar:not([hidden]) ~ #toast {
    left: auto;
    right: var(--v3-edge);
    top: calc(30 * var(--p));
    max-width: min(28%, calc(98 * var(--p)));
    overflow-wrap: anywhere;
    white-space: normal;
    text-align: start;
    font: calc(6.75 * var(--v3-type))/1.15 var(--font);
    text-wrap: balance;
    transform: none;
    animation: none;
  }
  html[lang=ar] #hud #ingame > #toast,
  html[lang=ar] #hud #ingame > #bossbar:not([hidden]) ~ #toast {
    right: auto;
    left: var(--v3-edge);
    font-size: calc(5.5 * var(--v3-type));
    line-height: 1.55;
  }
  #hud #ingame > #bossbar.mini:not([hidden]) {
    width: min(calc(112 * var(--p)), 44%);
    box-shadow:
      inset var(--p) var(--p) 0 0 var(--sky),
      inset calc(-1 * var(--p)) calc(-1 * var(--p)) 0 0 var(--ink),
      0 calc(-1 * var(--p)) 0 0 var(--ink),
      0 var(--p) 0 0 var(--ink),
      calc(-1 * var(--p)) 0 0 0 var(--ink),
      var(--p) 0 0 0 var(--ink),
      calc(2 * var(--p)) calc(3 * var(--p)) 0 0 color-mix(in srgb, var(--ink) 55%, transparent);
  }
  #hud #ingame > #bossbar .name {
    grid-column: 1;
    grid-row: 1;
    font: calc(5 * var(--v3-type))/1.15 var(--label);
    letter-spacing: calc(0.5 * var(--p));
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
    font: calc(4.75 * var(--v3-type))/1.15 var(--label);
    letter-spacing: calc(0.25 * var(--p));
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
    font-size: calc(4.75 * var(--v3-type));
    grid-column: 1 / -1;
    grid-row: 3;
    margin-top: calc(0.5 * var(--p));
  }
  #hud #ingame > #bossbar .enrage:empty {
    display: none;
  }
  html[lang=ar] #hud #ingame > #bossbar .name {
    font-size: calc(6 * var(--v3-type));
    letter-spacing: 0;
  }
  html[lang=ar] #hud #ingame > #bossbar .ph {
    font-size: calc(4.5 * var(--v3-type));
    letter-spacing: 0;
  }

  /* Score Plaque: top-right dark-ink arcade counter */
  #hud #ingame > #score {
    top: calc(6.5 * var(--p));
    right: var(--v3-edge);
    left: auto;
    padding: var(--p) calc(4 * var(--p)) calc(1.5 * var(--p));
    background: var(--v3-scrim);
    font-size: calc(15 * var(--v3-type));
    line-height: 0.94;
    color: var(--meta-accent, var(--yellow));
    box-shadow:
      inset var(--p) var(--p) 0 0 var(--slate),
      inset calc(-1 * var(--p)) calc(-1 * var(--p)) 0 0 var(--ink),
      0 calc(-1 * var(--p)) 0 0 var(--ink),
      0 var(--p) 0 0 var(--ink),
      calc(-1 * var(--p)) 0 0 0 var(--ink),
      var(--p) 0 0 0 var(--ink),
      calc(2 * var(--p)) calc(3 * var(--p)) 0 0 color-mix(in srgb, var(--ink) 55%, transparent);
  }
  #hud #ingame > #combo {
    top: calc(11 * var(--p) + 17 * var(--v3-type));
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
  #hud #ingame > #combo.on {
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: center;
    column-gap: calc(3 * var(--p));
  }
  #hud #ingame > #combo .mult {
    font-size: calc(11 * var(--v3-type));
  }
  #hud #ingame > #combo .num {
    font: calc(6.5 * var(--v3-type))/1.1 var(--font);
    margin: 0;
  }
  #hud #ingame > #combo .cbar {
    grid-column: 1 / -1;
    margin: var(--p) 0 0;
    width: 100%;
    height: calc(2 * var(--p));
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
    max-width: min(calc(92 * var(--p)), 28%);
    gap: calc(3 * var(--p));
  }
  #hud #ingame.has-face > #goals {
    /* The dock may compact this stack independently of the vitals above it. */
    top: calc((max(var(--v3-face), 20 * var(--v3-type)) + 11 * var(--p)) / var(--hf, 1));
  }
  #hud #ingame #goals #objective {
    min-width: min(100%, calc(72 * var(--p)));
    overflow-wrap: anywhere;
    width: 100%;
    padding: calc(2 * var(--p)) calc(3 * var(--p));
    --bg: var(--v3-scrim);
    --hi: var(--slate);
    --lo: var(--ink);
  }
  #hud #ingame #goals #objective .h {
    margin-block-end: var(--p);
    flex-wrap: wrap;
    align-items: center;
    gap: var(--p) calc(2 * var(--p));
    font: calc(4.75 * var(--v3-type))/1.2 var(--label);
    color: var(--yellow);
    text-shadow: none;
  }
  #hud #ingame #goals #objective .h > span:last-child {
    color: var(--ink);
    background: var(--yellow);
    padding-inline: calc(1.5 * var(--p));
    font: calc(6.75 * var(--v3-type))/1 var(--font);
    letter-spacing: 0;
    margin-inline-start: auto;
  }
  #hud #ingame #goals #objective .bar i:not(.on) { background: var(--slate); }
  #hud #ingame #goals #objective .t {
    font: calc(7.75 * var(--v3-type))/1.05 var(--font);
    text-wrap: balance;
    color: var(--white);
    text-shadow: none;
  }
  #hud #ingame #goals #objective .s {
    font: calc(6.25 * var(--v3-type))/1.12 var(--font);
    color: var(--mist);
    text-shadow: none;
  }
  html[lang=ar] #hud #ingame #goals #objective :is(.h, .h > span:last-child, .s, .challenge, .done) {
    font-size: calc(5 * var(--v3-type));
    line-height: 1.55;
    letter-spacing: 0;
  }
  html[lang=ar] #hud #ingame #goals #objective .t {
    font-size: calc(5.5 * var(--v3-type));
    line-height: 1.45;
  }
  #hud #ingame #goals #wevent :is(.h, .tag) {
    font-size: calc(4.75 * var(--v3-type));
    flex-wrap: wrap;
    overflow-wrap: anywhere;
  }
  #hud #ingame #goals #wevent .row {
    font-size: calc(6 * var(--v3-type));
    flex-wrap: wrap;
    overflow-wrap: anywhere;
  }
  #hud #ingame #goals #spice > div {
    --bg: var(--v3-scrim);
    min-width: calc(52 * var(--p));
    font: calc(5.5 * var(--v3-type))/1.15 var(--font);
    text-shadow: none;
  }
  #hud #ingame #goals[data-v3-quiet="1"]:not([data-hf-open]) :is(#objective, #spice > .challenge):not([data-hf-hot]) {
    opacity: 0.97;
  }
  #hud #ingame #goals[data-v3-quiet="1"]:not([data-hf-open]) #objective:not([data-hf-hot]) .s,
  #hud #ingame #goals[data-v3-quiet="1"]:not([data-hf-open]) #spice > .challenge:not([data-hf-hot]) > i {
    display: none;
  }
  #hud #ingame #goals #objective.done :is(.h,.s) { color: var(--lime); }
  #hud #ingame #goals #objective.failed :is(.h,.s) { color: var(--orange); }

  /* The tank paints only its content box. Reserve a separate footer below
     it, so the ten fill steps cover exactly the visible tank, including 10%. */
  #hud #ingame > #meters {
    z-index: 1;
    bottom: calc(6 * var(--p));
    gap: calc(4.5 * var(--p));
  }
  #hud #ingame #meters .pip {
    --footer: calc(8 * var(--v3-type));
    flex: none;
    min-width: calc(24 * var(--v3-type));
    width: max-content;
    height: calc(16 * var(--p) + var(--footer));
    padding: var(--p) var(--p) var(--footer);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-end;
    position: relative;
  }
  #hud #ingame #meters .pip[hidden] { display: none; }
  #hud #ingame #meters .pip > kbd.prompt {
    z-index: 3;
    transform: translate(-50%, -62%);
  }
  #hud #ingame #meters .pip kbd.prompt .kc {
    padding: calc(0.5 * var(--p)) calc(1.5 * var(--p)) var(--p);
    font: calc(4.75 * var(--v3-type))/1.1 var(--label);
  }
  #hud #ingame #meters .pip > span {
    z-index: 2;
    flex: none;
    margin: 0 0 calc(-1 * var(--footer));
    padding-inline: var(--p);
    font: calc(6.5 * var(--v3-type))/var(--footer) var(--font);
    letter-spacing: 0;
    color: var(--white);
    text-align: center;
    text-shadow: none;
    white-space: nowrap;
  }
  html[lang=ar] #hud #ingame #meters .pip > span {
    font-size: calc(4.5 * var(--v3-type));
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
  /* Reserve the centred bank on both sides. A seventh slot can wrap
     at large zoom without shrinking its numeral or covering a keycap. */
  #hud #ingame > :is(#loadout, #mods) {
    max-width: calc(50% - var(--v3-edge) - 69 * var(--v3-type));
    flex-wrap: wrap;
  }
  #hud #ingame > #loadout .row {
    flex-wrap: wrap;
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
    font: normal calc(5.5 * var(--v3-type))/1 var(--display);
    padding: 0 var(--p);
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

  /* Only shown while there are other markers. */
  #hud #ingame > #minimap:not([hidden]) {
    right: var(--v3-edge);
    left: auto;
    bottom: calc(25 * var(--p));
    width: calc(34 * var(--p));
    height: calc(34 * var(--p));
    --bg: color-mix(in srgb, var(--ink) 86%, transparent);
    --hi: var(--slate);
    --lo: var(--ink);
    opacity: 0.94;
  }
  #hud #ingame > #minimap[data-v3-quiet="1"] {
    opacity: 0.78;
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
    right: calc(50% + var(--v3-clock) + 3 * var(--p));
  }
  html[lang=ar] #hud #ingame > #score,
  html[lang=ar] #hud #ingame > #combo {
    right: auto;
    left: var(--v3-edge);
    text-align: left;
  }
  html[lang=ar] #hud #ingame > #combo { transform-origin: left top; }
  html[lang=ar] #hud #ingame > #combo .cbar {
    margin-block-start: calc(2 * var(--p)); margin-inline-end: auto;
  }
  html[lang=ar] #hud #ingame > #goals {
    left: auto;
    right: var(--v3-edge);
    align-items: flex-start;
    text-align: start;
  }
  html[lang=ar] #hud #ingame > #goals > #spice {
    align-items: flex-start;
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

/* At 720p a level digit in the display face is just a thin stroke.
   Give it the same readable body face as the objective counter. */
@media (min-width: 901px) and (min-height: 501px) and (max-height: 820px) {
  #hud #ingame > #loadout .slot i,
  #hud #ingame > #mods .mod i {
    font: normal calc(6.75 * var(--v3-type))/1 var(--font);
    min-width: calc(5 * var(--p));
    text-align: center;
  }
  #hud #ingame #goals #wevent { --bg: var(--v3-scrim); }
  #hud #ingame #goals #wevent .bar i:not(.on) { background: var(--slate); }
  #hud #ingame #goals #wevent :is(.h, .tag) {
    font-size: calc(5.25 * var(--v3-type));
    letter-spacing: 0;
  }
  #hud #ingame #goals #wevent .row,
  #hud #ingame #objective > :is(.challenge, .done) {
    font-size: calc(6.75 * var(--v3-type));
  }
  html[lang=ar] #hud #ingame #goals #wevent :is(.row, .h, .tag) {
    font-size: calc(5 * var(--v3-type));
    line-height: 1.55;
  }
}

/* Compact combat retains key prompts for abilities without an in-world meter. */
#hud #ingame.compact-combat > #loadout,
#hud #ingame.compact-combat.foot-gauge #meters > #dashpip,
#hud #ingame.compact-combat #goals:not([data-hf-open]) #objective:not(.done):not(.failed) > :is(.challenge,.s) {
  display: none;
}
#hud #ingame.compact-combat #meters .pip:not([hidden]) {
  height: calc(5 * var(--p) + var(--footer));
  min-width: calc(24 * var(--v3-type));
}
#hud #ingame.compact-combat > #bossbar:not([hidden]) {
  opacity: 1;
  animation: none;
  transition: none;
}
#hud #ingame.compact-combat #objective .bar { margin-block-start: var(--p); }
body:has(#hud[data-screen="none"]) > :is(.px-bit, .px-float) { display: none; }

/* Playable-title hint chip: ink-backed so it reads crisply over grass */
#hud #cine .cn-tp {
  bottom: calc(10 * var(--p));
  width: fit-content;
  max-width: calc(100vw - 8 * var(--p));
  padding: var(--p) calc(3.5 * var(--p));
  background: color-mix(in srgb, var(--ink) 90%, transparent);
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

/* Keep the checker backdrop as part of the optional retro look. */
body:not(.retro-look) #hud .screen.dim {
  background: color-mix(in srgb, var(--ink) 73%, transparent);
}
body:not(.retro-look) #hud #scr-title::before {
  background: color-mix(in srgb, var(--ink) 20%, transparent);
  mask: none;
}
#hud #scr-consent:not([hidden]) {
  display: grid;
  grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr);
  gap: calc(12 * var(--p));
  padding-inline: 7%;
  align-items: center;
  align-content: safe center;
}

#hud #scr-consent .consent-brand {
  display: grid;
  justify-items: center;
  gap: calc(8 * var(--p));
  zoom: 1;
}
#hud #scr-consent .logo {
  font-size: min(8vw, calc(28 * var(--p)));
  line-height: 1;
  direction: ltr;
}
#hud #scr-consent figure {
  width: 92%;
  margin: 0;
  padding: var(--p);
  background: var(--ink);
  box-shadow: 0 0 0 var(--p) var(--yellow), 0 0 0 calc(3 * var(--p)) var(--ink);
}
#hud #scr-consent img { display: block; width: 100%; height: auto; }
#hud #scr-consent .playtest-card {
  width: 100%; max-height: none;
  zoom: min(var(--ui), 1.15);
  padding: calc(6 * var(--p));
  border-color: var(--sky);
  box-shadow: 0 0 0 calc(2 * var(--p)) var(--ink);
  background: var(--ink);
  text-shadow: none;
}
#hud #scr-consent h1 { font-size: calc(12 * var(--v3-type)); line-height: 1.15; }
#hud #scr-consent p { font: calc(6.5 * var(--v3-type))/1.3 var(--font); }
#hud #scr-consent .menu {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: calc(5 * var(--p)); margin-block: calc(5 * var(--p)) 0;
}
#hud #scr-consent .menu button {
  width: 100%;
  min-height: calc(19 * var(--p));
  font: calc(11 * var(--v3-type))/1.2 var(--display);
}
[lang=ar] #hud #scr-consent :is(h1, p, .menu button) { line-height: 1.65; }
@media (max-width: 800px), (max-height: 500px) {
  #hud #scr-consent:not([hidden]) { grid-template-columns: minmax(0, 1fr); gap: calc(3 * var(--p)); }
  #hud #scr-consent figure { display: none; }
  #hud #scr-consent .playtest-card { zoom: min(var(--ui), 1); }
}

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
  font-size: calc(28 * var(--v3-type));
  line-height: 0.92;
  gap: 0.16em;
}
#hud #scr-title.menu-home .tagline {
  margin-top: calc(5 * var(--p));
  padding: calc(1.5 * var(--p)) calc(3.5 * var(--p));
  background: var(--navy);
  color: var(--cyan);
  font: calc(4 * var(--v3-type))/1.2 var(--label);
  letter-spacing: calc(0.5 * var(--p));
  box-shadow:
    inset var(--p) 0 0 0 var(--yellow),
    0 calc(-1 * var(--p)) 0 0 var(--ink),
    0 var(--p) 0 0 var(--ink),
    calc(-1 * var(--p)) 0 0 0 var(--ink),
    var(--p) 0 0 0 var(--ink);
}
[lang=ar] #hud #scr-title.menu-home .tagline {
  font-size: calc(4.2 * var(--v3-type));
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
  font-size: calc(8.5 * var(--v3-type));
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
  font-size: calc(14 * var(--v3-type));
}
#hud #scr-title.menu-home .menu-play small {
  font-size: calc(6 * var(--v3-type));
  color: var(--ink);
  text-shadow: none;
}
[lang=ar] #hud #scr-title.menu-home .menu-play b {
  font-size: calc(10 * var(--v3-type));
}
[lang=ar] #hud #scr-title.menu-home .menu-primary > .menu > button {
  font-size: calc(7 * var(--v3-type));
}

/* Keep the registered artwork for non-live menu consumers. The title
   camera frames Rookie directly and the hidden image stays lazy. */
#hud #scr-title.menu-home .v3-title-art { display: none; }
#hud[data-screen="title"] > .dmg { display: none; }

/* Title Footer & Credits: solid dark-ink strips so copy never fades into bright grass */
#hud #scr-title.menu-home .menu-footer {
  width: fit-content;
  padding: calc(2 * var(--p)) calc(4 * var(--p));
  background: var(--ink);
  color: var(--white);
  font: calc(4.2 * var(--v3-type))/1.2 var(--label);
  box-shadow:
    inset var(--p) var(--p) 0 0 var(--night),
    0 0 0 var(--p) var(--ink);
}
[lang=ar] #hud #scr-title.menu-home .menu-footer {
  font-size: calc(4.6 * var(--v3-type));
}
#hud #scr-title.menu-home > .credits {
  position: absolute;
  left: auto;
  inset-inline-start: calc(5 * var(--p));
  bottom: calc(3 * var(--p));
  width: fit-content;
  max-width: 85%;
  zoom: 1;
  padding: calc(0.5 * var(--p)) calc(2 * var(--p));
  background: color-mix(in srgb, var(--ink) 88%, transparent);
  color: var(--mist);
  opacity: 1;
  font: min(1.3vw, calc(5 * var(--p)))/1.2 var(--font);
  text-shadow: none;
}
[lang=ar] #hud #scr-title.menu-home > .credits {
  font-size: min(0.92vw, calc(4 * var(--p)));
  line-height: 1.5;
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

/* Reserve the open side for the hero. */
@media (min-width: 1000px) and (min-height: 600px) {
  #hud #scr-title.menu-home:not([hidden]) {
    display: grid;
    grid-template-columns: minmax(0, calc(114 * var(--p))) 1fr;
    grid-template-rows: auto auto auto;
    align-content: center;
    align-items: center;
    row-gap: calc(7 * var(--p));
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
  #hud #scr-title.menu-home .menu-footer {
    grid-column: 1 / 3;
    grid-row: 3;
    justify-self: start;
  }
}
@media (min-width: 1000px) and (max-height: 820px) {
  #hud #scr-title.menu-home:not([hidden]) {
    row-gap: calc(6 * var(--p));
    padding-block: calc(4 * var(--p));
  }
  #hud #scr-title.menu-home .logo {
    font-size: calc(25.5 * var(--v3-type));
  }
  #hud #scr-title.menu-home .tagline {
    margin-top: calc(3 * var(--p));
  }
  #hud #scr-title.menu-home .menu-primary {
    padding: calc(3 * var(--p));
  }
  #hud #scr-title.menu-home .menu-primary > .menu {
    gap: calc(3.5 * var(--p));
  }
  #hud #scr-title.menu-home .menu-primary > .menu > button.menu-play {
    min-height: calc(17 * var(--p));
  }
}
@media (max-width: 999px), (max-height: 599px) {
  #hud #scr-title.menu-home .menu-home-body { display: contents; }
  #hud #scr-title.menu-home .menu-primary { width: min(100%, calc(105 * var(--p))); }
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
  font: calc(6.5 * var(--v3-type))/1.25 var(--font);
  color: var(--white);
}
[lang=ar] #hud #scr-play .v3-run-hero .run-summary {
  font-size: calc(5.5 * var(--v3-type));
  line-height: 1.6;
}
#hud #scr-play .run-card > .continue {
  --bg: var(--green);
  --hi: var(--lime);
  --lo: var(--teal);
  font-size: calc(11 * var(--v3-type));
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
  font: calc(7.5 * var(--v3-type))/1.1 var(--display);
  color: var(--white);
}
#hud #scr-play .run-modes button small {
  grid-column: 2;
  font: calc(5 * var(--v3-type))/1.2 var(--font);
  color: var(--mist);
}
[lang=ar] #hud #scr-play .run-modes button :is(b, small) {
  line-height: 1.65;
  letter-spacing: 0;
}
@media (max-width: 549px) {
  #hud #scr-play .run-layout { grid-template-columns: minmax(0, 1fr); }
  #hud #scr-play .v3-run-hero { grid-template-columns: calc(18 * var(--p)) minmax(0, 1fr); }
  #hud #scr-play .v3-run-hero .v3-hero-art { width: calc(18 * var(--p)); height: calc(18 * var(--p)); }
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
  font: calc(8 * var(--v3-type))/1 var(--display);
  color: var(--yellow);
}
#hud #scr-modes .v3-hero-spotlight .hero-note {
  font: calc(5 * var(--v3-type))/1.25 var(--font);
  color: var(--white);
  margin: 0;
  text-align: start;
}
[lang=ar] #hud #scr-modes .v3-hero-spotlight .v3-hero-name {
  font-size: calc(6.5 * var(--v3-type));
  line-height: 1.3;
}
[lang=ar] #hud #scr-modes .v3-hero-spotlight .hero-note {
  font-size: calc(4.6 * var(--v3-type));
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
  min-width: min(100%, calc(66 * var(--p)));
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
/* The lock owns a row above the last ribbon even when its label wraps.
   Keep that row's space after unlocking so neither card nor pointer moves. */
#hud #scr-levelup .card .lock {
  display: block;
  position: static;
  order: 1;
  width: 92%;
  height: calc(1.5 * var(--p));
  flex: none;
  background: transparent;
}
#hud #scr-levelup .card.locked .lock { position: relative; inset: auto; background: var(--mist); }
#hud #scr-levelup .card .slot-ribbon {
  order: 2;
  margin: 0 calc(-4 * var(--p)) calc(-4 * var(--p));
  padding-block: calc(1.5 * var(--p));
  line-height: 1.25;
}
#hud #scr-levelup .card.rolling :is(.name, .desc) {
  color: var(--ink);
  background: none;
}
#hud #scr-levelup .card.land :is(.name, .desc) { animation: none; }
#hud #scr-levelup .card .name { overflow-wrap: anywhere; }
@media (min-width: 760px) {
  #hud #scr-levelup .card .cnums .cn {
    font: calc(7 * var(--v3-type))/1.08 var(--font);
    column-gap: var(--p);
  }
  #hud #scr-levelup .card .cnums .cn i {
    font: calc(5.75 * var(--v3-type))/1.1 var(--font);
    letter-spacing: 0;
    text-align: start;
    overflow-wrap: anywhere;
    color: var(--cyan);
  }
  #hud #scr-levelup .card :is(.tag-chip, .offer-context, .offer-context .set-chip, .offer-context .armour-hint) {
    font: calc(5.75 * var(--v3-type))/1.18 var(--font);
    letter-spacing: 0;
    white-space: normal;
    overflow-wrap: anywhere;
    text-wrap: balance;
  }
  #hud #scr-levelup .card .offer-context.recipe { padding-block: var(--p); }
  #hud #scr-levelup .card .chips { gap: calc(1.5 * var(--p)); }
  [lang=ar] #hud #scr-levelup .card :is(.tag-chip, .offer-context, .offer-context .set-chip, .offer-context .armour-hint, .cnums .cn i) {
    font-size: calc(5 * var(--v3-type));
    line-height: 1.5;
  }
}
@media (min-width: 901px) {
  #hud #scr-levelup > * { zoom: min(var(--ui), 1.1); }
  /* These side panels use viewport coordinates. Keep the gutters stable
     while menu contents zoom or a queued tip arrives during the deal. */
  #hud #scr-levelup > .ft-help { zoom: min(var(--ui), 1); text-align: start; }
  #hud.menu-open[data-screen=levelup] > #ob-tip { zoom: 1; }
  #hud #scr-levelup > h1 { margin-block-end: calc(4 * var(--p)); }
}
@media (min-width: 1600px) and (min-height: 900px) {
  #hud #scr-levelup .ft-help { font: calc(5.5 * var(--v3-type))/1.2 var(--font); }
  #hud #scr-levelup .ft-help :is(.ft-chip, small),
  #hud #scr-levelup .card :is(.kind, .slot-ribbon) {
    font-size: calc(4 * var(--v3-type));
    line-height: 1.3;
    letter-spacing: 0;
  }
  [lang=ar] #hud #scr-levelup .ft-help { line-height: 1.6; }
}
/* Pull NEW ribbon & number keycap inside card top corners so adjacent cards NEVER collide */
#hud #scr-levelup .card .key {
  top: calc(-3 * var(--p));
  left: auto;
  inset-inline-start: calc(2 * var(--p));
  width: calc(8 * var(--p));
  height: calc(8 * var(--p));
  font: calc(6 * var(--v3-type))/1 var(--display);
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
  font: calc(4 * var(--v3-type))/1.1 var(--label);
}
[lang=ar] #hud #scr-levelup .card .ribbon {
  font-size: calc(4 * var(--v3-type));
}
/* Replace 1-line ellipsis clipping with crisp balanced 3-line wrap */
#hud #scr-levelup .card > .desc {
  white-space: normal;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
  text-wrap: balance;
  font-size: calc(5.8 * var(--v3-type));
  line-height: 1.25;
}
[lang=ar] #hud #scr-levelup .card > .desc {
  font-size: calc(4.8 * var(--v3-type));
  line-height: 1.5;
}
#hud #scr-levelup .card .name {
  font-size: calc(7.8 * var(--v3-type));
  line-height: 1.1;
}
[lang=ar] #hud #scr-levelup .card .name {
  font-size: calc(6 * var(--v3-type));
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
  #hud #scr-levelup button.card { gap: calc(1.75 * var(--p)); }
  #hud #scr-levelup .card > .desc {
    font-size: calc(5.4 * var(--v3-type));
    -webkit-line-clamp: 4;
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
    font-size: calc(4.8 * var(--v3-type));
    line-height: 1.15;
  }
  #hud #scr-shop .owned-mod > .desc,
  #hud #scr-shop .owned-mod > .mod-next {
    text-align: start;
    font-size: calc(4.2 * var(--v3-type));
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
    font-size: calc(4.2 * var(--v3-type));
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
    font-size: calc(4 * var(--v3-type));
    line-height: 1.15;
  }
  [lang=ar] #hud #scr-shop .owned-mod > .name {
    font-size: calc(4.5 * var(--v3-type));
    line-height: 1.25;
  }
  [lang=ar] #hud #scr-shop .owned-mod > :is(.desc, .mod-next) {
    font-size: calc(4.2 * var(--v3-type));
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
