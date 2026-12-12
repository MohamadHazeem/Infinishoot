Lane v3-ui: a clear, confident HUD, menus and key art.
Owns: src/ui/**, src/style.css, index.html (fonts only), public/art/** (new), tests/v3ui.test.ts, notes/lanes/v3-ui.md.
Build:
(1) HUD: larger and readable from a couch at 1080p and 720p, far fewer panels on screen during play (merge, collapse, fade when idle), a clear hierarchy (life, level/XP, timer and boss bar, abilities), consistent spacing, crisp pixel type at integer scales; keep the dock layout system, UI SCALE, prompts and Arabic right-to-left working.
(2) Menus: a title screen with presence (the live 3D scene behind it, strong logo treatment, key art), run setup, level-up cards, shop, pause and game over restyled into one premium, consistent visual language. Keep the pixel-art identity (the owner rejected glossy gradients and soft-shadow "AI slop" before) but at a much higher craft level: bold shapes, generous spacing, purposeful animation.
(3) Key art: if your tools can generate images, make title key art and mode/hero card art in a consistent original style (no copyrighted characters), save them under public/art/ as WebP <= 250 KB each with alt text, and use them in the menus; otherwise compose key art from in-engine captures.
(4) Every screen checked at 1280x720 and 1920x1080 in English and Arabic with no clipping or overlap; the existing UI tests (tests/uipolish.test.ts and friends) keep passing.
