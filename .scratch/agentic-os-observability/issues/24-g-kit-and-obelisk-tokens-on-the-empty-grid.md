# 24: The G kit and the Obelisk tokens on the empty reference grid

**What to build:** Jarvis's root page in the Agentic OS repo shows the seven regions of the reference grid, empty, built from the G kit alone and wearing the Obelisk tokens. This proves the kit carries the layout before any section is built on it, and sets up the browser checks every later page ticket extends. See the [Jarvis spec](../spec-jarvis.md), sections "Ground", "What is copied from FounderOS" (the G kit row), "Layout" and "Testing Decisions" (seam 2), stories 10, 64–67 and 70.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The G kit is copied from FounderOS (commit e26392c) with the CSS it needs cut from the global stylesheet, the Tailwind config, the Geist fonts, the palette and appearance code and the number formatter. Each copied file keeps the MIT notice, and the repo's licence notices name FounderOS.
- [ ] The kit's CSS applies under `data-ui="glados"` on `<html>`, which Jarvis sets.
- [ ] The kit's palette slots are mapped to Obelisk tokens in one place. The repo holds a copy of the tokens, and a check fails when it differs from the roadmap repo's `DESIGN.md`.
- [ ] The root page lays out the seven regions at 1440 px as the spec's layout table says: top strip, section tabs, focus panel (about 300 px), centre, stack findings (about 300 px), the lower row of three panels, and the eight tier cards. Each region is empty but labelled.
- [ ] Nothing on the page imports a component from outside the G kit, and the page has no three.js.
- [ ] Playwright runs against the running app with a fixture vault. It checks that the seven regions are present and placed as the table says, and that every control is reachable by keyboard with focus visible.
- [ ] Siteimprove Alfa runs under Playwright and passes on the page.
- [ ] The existing note and summary routes and the engine's tests still pass.
