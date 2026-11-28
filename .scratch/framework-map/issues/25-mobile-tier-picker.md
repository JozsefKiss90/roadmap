# 25: Mobile tier picker

**What to build:** On a phone held upright, a compact picker sits above the wrapped stack and opens the same eight tier rows as the desktop index. Choosing a row goes to that tier and closes the list.

Read the layout from the Figma file of ticket 22 through Framelink, then run stages 4 to 7 of `docs/agents/design-loop.md` and write a pass record for each pass.

**Blocked by:** 24

**Status:** wontfix

- [ ] At 390×844 and 360×640 the closed picker fits above the wrapped stack and names the current tier
- [ ] Opening it shows the eight rows, T7 to T0, each a touch target of at least 44×44 px
- [ ] Choosing a row sets the same view state as on desktop and closes the list; Escape and a tap outside close it without a change
- [ ] The picker works with the keyboard and a screen reader, and focus returns to it when the list closes
- [ ] The picker does not collide with the bar, the legend or the detail card in the upright and narrow page layouts
- [ ] Named views for the picker closed and open are added to the screenshot states
- [ ] `npm run typecheck`, `npm test`, `npm run accessibility` and `npm run touch` pass
- [ ] The latest pass record has no open finding above `minor`, or three passes have run and the open findings are listed under Comments for the user

## Comments

### 2026-11-28: dropped

The picker was the phone's form of the tier index, the flat list of eight rows that the user dropped on 2026-11-28 (see the last comment of ticket 22). The phone keeps the layout it has today. What a phone shows when the single 3D obelisk comes is a question in ticket 24.
