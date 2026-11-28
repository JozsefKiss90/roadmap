# 26: Sync Figma and run the full gate

**What to build:** The redesign is closed out. Figma agrees with the map as built, the parts of the map outside the 3D scene follow the new look, the four final frames are captured, and the full screenshot gate passes on the final build.

This is stage 8 of `docs/agents/design-loop.md`, followed by the finished-ticket gate. The user has agreed that this ticket is the go-ahead for the full `npm run screenshots` run. It is heavy and was once stopped for low memory: run it once, with memory free, and if it is stopped again, write that under Comments and leave it for the user.

**Blocked by:** 22, 23

**Status:** ready-for-agent

- [ ] Where the built map deliberately differs from the Figma frames, Figma is updated, and a fresh Framelink read matches what the map shows
- [ ] The static picture for a browser with no WebGL uses the new plate and mark colours
- [ ] The style guide's map section and `DESIGN.md` describe the look as now built
- [ ] The four final frames are captured from the built file: desktop overview and focused T6 tier at 1920×1080, the four-step material study at 1600×1000, and the phone overview at 390×844
- [ ] In those captures text and contours are sharp, guarded dashes are open and adjacent glows do not merge
- [ ] `npm run build` passes, and the built file is under 5 MB
- [ ] `npm run accessibility` and `npm run touch` pass on the final build
- [ ] `npm run screenshots` passes on the final build
- [ ] Every finding marked `accepted` in the pass records says who accepted it
- [ ] A short note under Comments names the edge treatment chosen in ticket 23 and anything that differs from the plan

## Comments

### 2026-11-28: changed

The mobile tier picker is dropped (ticket 25), so the fourth frame is the phone overview. This ticket now also waits for ticket 22, whose Figma file is still to be corrected.
