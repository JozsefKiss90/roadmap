# 32: The Timeline section

**What to build:** The Timeline shows when the stack changed: moves per month, stacked by tier, read from the move log. See the [Jarvis spec](../spec-jarvis.md), sections "Day-one state" and "Read-only routes", stories 22 and 23.

**Blocked by:** 27

**Status:** ready-for-agent

- [ ] Moves are counted per month and stacked by tier, read from the move log through the read module.
- [ ] When the log is empty the section says plainly that there are no moves yet.
- [ ] `section=timeline` survives a reload.
- [ ] A test covers a fixture log with moves across months and tiers, and the empty log.
- [ ] Playwright: the chart on the fixture vault and the empty state on the day-one fixture. Alfa passes.
