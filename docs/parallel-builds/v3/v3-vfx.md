Lane v3-vfx: effects with weight and light.
Owns: src/game/{fx.ts,particles.ts,vfx.ts (presentation code only; keep the effects-bus message formats compatible),scars.ts,bulletShapes.ts,enemyBulletView.ts}, src/render/{particlesCompute.ts,particlesGpu.ts,particlesShader.ts,particlesUpload.ts,groundScars.ts,biomeFx.ts,noiseGovernor.ts,worldEventView.ts}, new src/render/vfx*.ts, tests/v3vfx.test.ts, notes/lanes/v3-vfx.md.
Build:
(1) Player projectiles that glow, trail and light the ground (through the light cluster per the CONTRACT), with a distinct shape per weapon family; enemy shots stay their own readable colour family with crisp dark outlines.
(2) Layered impacts and explosions: flash, fireball with procedural flipbook-style noise, smoke that lingers and drifts, sparks, debris chunks, a shockwave ring with screen-space distortion, scorch decals; scale by size so small hits stay light and boss deaths are spectacular.
(3) Hit feedback: enemy hit flashes, damage pops, crits that feel special, kill bursts per enemy family, level-up and evolution moments, chest openings, boss phase changes with screen punch (brief chromatic pulse, radial blur, flash) that respects REDUCE FLASHING.
(4) Weather and ambient effects (rain, snow, embers, fireflies, neon haze) upgraded to the new look.
Readability first: a crowd of 150 with 500 projectiles must stay readable; keep within <= 1.5 ms GPU at peak and keep the effects governor working.
