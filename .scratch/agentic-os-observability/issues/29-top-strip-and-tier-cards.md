# 29: The top strip and the tier cards

**What to build:** The top strip says how far the Agentic OS has come and whether the vault is sound, and the eight tier cards compare the tiers at a glance. The page keeps these numbers current without a server process watching files. See the [Jarvis spec](../spec-jarvis.md), sections "Layout", "What Jarvis shows for the three axes" and "Read-only routes", stories 2–9, 62 and 63.

**Blocked by:** 26, 27

**Status:** done

- [x] The strip shows catalogued, implemented and retired counts, the lint grade as errors, findings and to-dos, uncovered needs, unlinked tools and the snapshot's matrix commit, from the summary and graph routes.
- [x] The in-attention slot reads "not checked", never a count.
- [x] Eight tier cards, T0 to T7 left to right, each show catalogued, implemented and retired counts. A click on a card focuses its tier. No attention mark is drawn while no health route exists.
- [x] The page polls the summary and graph routes when the window regains focus and on a slow interval. There is no file watcher and no server push.
- [x] Nothing on the page writes, runs a command or calls anything that acts.
- [x] Playwright: the strip and cards on the fixture vault and the day-one fixture, with "not checked" in the strip; a changed fixture shows on the next poll; a tier card focuses from the keyboard. Alfa passes.

## Comments

**2026-12-03, built by an agent.** On branch `jarvis-29-33` of the Agentic OS repo (worktree `/home/jozsef/Code/agentic-os-int`), not merged into `main` and not pushed. Tickets 29 to 33 were built in parallel on branches `ticket-29` to `ticket-33`, all cut from `ticket-28`, then merged into `jarvis-29-33`. That branch has three commits of its own: `18ab312`, the last merge, which covers every section in the centre; `1329940`, a CSS block fix after the merge; and `35a6394`, the review fixes. `jarvis-29-33` contains `ticket-28`, so merging it brings 24 to 28 with it.

After the review: `npm run typecheck` passes, `npm test` passes (1540 passed, 4 skipped), and Playwright passes 88 of 88 on the whole suite. The vault lint is unchanged: 0 errors, 1 finding, 162 to do.

Built in `272e4ef`. Main files: `TopStrip.tsx`, `TierCards.tsx`, `strip-numbers.ts`, `use-summary.ts` and `polled-route.ts`, a shared polling store that keeps one request per route per poll whoever reads it. Tests: `tests/strip-numbers.test.ts`, `tests/browser/top-strip.spec.ts` and `top-strip-day-one.spec.ts`.

For the owner to confirm:
- Uncovered needs counts the targets of the graph route's uncovered-need finding.
- A tier the snapshot lacks shows 0/0/0 and offers nothing to click.
- The attention computation is in place and turns on when a health route passes readings in.
- "A changed fixture shows on the next poll" is proven by rewriting the route's answer in the browser, not by changing the shared fixture vault on disk. The route cache's reaction to a vault change is not checked in the browser.
