# Where InfiniShoot stands (final, 2026-12-16)

The owner closed the project on 2026-12-15: "let's finish whatever we are working on, merge and deploy everything and then that's it, I don't want to work on this game anymore, what we have done is more than enough." Nothing is in progress. Start new work only if the owner asks.

## What shipped
- `main` = the v3 final release (PR #12): every v3 round and the round-6 lanes listed in PLAN.md (v3 section and the 2026-12-16 decision log entry). GitHub Pages deploys `main`: https://mohamadhazeem.github.io/Infinishoot/
- The online Worker (server/) did not change in v3 and was not redeployed.
- Desktop builds (exe, dmgs) are made by pushing a `v*` tag; no tag was pushed for this release.

## Measured at release
- Skilled bot (40 runs Normal, 20 Hard/Assist): Assist 90%, Normal 50% (stage clears 97.5/80/75/50%), Hard 25%.
- Sound (8 recordings of real gameplay, scripts/agents/listen.mjs): combat -14.5 to -15.7 LUFS, true peak -1.8 dBTP, no clipping.
- Independent final review (Gemini, looked at 1080/720 captures and listened): scenes 4.5-5 -> 6/10, sound 3.5-5 -> 4.5-7/10; its release blockers (brushfire look, title framing, floating prop roofs, mech sub-bass, a doubled boss line) were fixed before release.
- Performance: a clean pass of `npm run bench:real -- --check` was impossible on the release night (the Mac was at load 45-190 from other work; identical scenes swung 14-60 fps). Instead the deployed main and the release ran back to back under the same load: mean 51.8 vs 52.4 fps over 61 scenes; every unthrottled scene 52-60 fps in the release, 1080p HIGH and shadows at 60. The 4x CPU-throttled LOW cases swing in both builds (they missed their budget before v3 too). Re-run bench:real on a quiet machine to certify the 8 ms GPU p95 gate.
- CI on the release: build, full unit suite, smoke, visual and balance (Linux baselines refreshed from the release run, every image looked at).

## Not done (for the record)
- The north-star target of 8/10 per scene and per sound clip was not reached.
- Nobody has play-tested v3 by hand; no real co-op session with people.
- Owner decision never taken: cutting or merging the overlapping systems the gameplay review flagged (crafting, mutations, last stand, rewind outside Assist, the manual cash-in button, the opening shop; folding rule cards, capstones, curses and pacts, the four event systems).
- Optional follow-ups noted by lanes: ring styles still use the legacy colour path in some call sites (v3r6-fx notes); the rewind does not restore the ground-chemistry grid (v3r6-chem notes); FEVER star pops are in C pentatonic, not the stage key (v3r6-fever notes).

## Where things are
- Lane notes: notes/lanes/<lane>.md (v3r6-look, v3r6-fx, v3r6-world, v3r6-audio, snd-music, snd-music-world, v3r6-boss, v3r6-fever, v3r6-chem, gp-pace, gp-feel, gp-int).
- Review reports, briefs and logs are in the git-ignored .agent-logs/ of the main checkout (review-final.log, review-sound-r6.log, research-wow.log, briefs/).
- Final captures: shots/v3-r6 (on the wrapup branch); sound recordings: shots/wrapup/listen.
