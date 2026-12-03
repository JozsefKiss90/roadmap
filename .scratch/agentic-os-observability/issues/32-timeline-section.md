# 32: The Timeline section

**What to build:** The Timeline shows when the stack changed: moves per month, stacked by tier, read from the move log. See the [Jarvis spec](../spec-jarvis.md), sections "Day-one state" and "Read-only routes", stories 22 and 23.

**Blocked by:** 27

**Status:** done

- [x] Moves are counted per month and stacked by tier, read from the move log through the read module.
- [x] When the log is empty the section says plainly that there are no moves yet.
- [x] `section=timeline` survives a reload.
- [x] A test covers a fixture log with moves across months and tiers, and the empty log.
- [x] Playwright: the chart on the fixture vault and the empty state on the day-one fixture. Alfa passes.

## Comments

**2026-12-03, built by an agent.** On branch `jarvis-29-33` of the Agentic OS repo (worktree `/home/jozsef/Code/agentic-os-int`), not merged into `main` and not pushed. Tickets 29 to 33 were built in parallel on branches `ticket-29` to `ticket-33`, all cut from `ticket-28`, then merged into `jarvis-29-33`. That branch has three commits of its own: `18ab312`, the last merge, which covers every section in the centre; `1329940`, a CSS block fix after the merge; and `35a6394`, the review fixes. `jarvis-29-33` contains `ticket-28`, so merging it brings 24 to 28 with it.

After the review: `npm run typecheck` passes, `npm test` passes (1540 passed, 4 skipped), and Playwright passes 88 of 88 on the whole suite. The vault lint is unchanged: 0 errors, 1 finding, 162 to do.

Built in `112d0d8`. It adds a read-only route, `GET /api/timeline` (`engine/routes/timeline.ts`), which reads `log.md` and the snapshot through the read module and is cached on its key. The spec's "Read-only routes" table should gain this route. Main files: `TimelineSection.tsx`, `timeline-chart.ts` and `use-timeline.ts`, on the shared polling store. Tier colours are in `design/obelisk-palette.ts`. Tests: `tests/timeline-route.test.ts` (route seam) and `tests/browser/timeline.spec.ts` / `timeline-day-one.spec.ts`. The vault fixture now dates beta's promotion 2026-10-07 and gamma's 2026-12-01.

For the owner to confirm:
- A move whose tool is missing from the matrix is counted under "No tier".
- Log lines that do not read as a move are counted and mentioned under the chart.
