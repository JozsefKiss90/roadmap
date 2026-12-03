# 30: The stack findings panel and section

**What to build:** The worst stack findings are always in view in the upper right, and the Findings section lists all five rules with their targets. A click on a target focuses it. See the [Jarvis spec](../spec-jarvis.md), section "Stack findings", stories 25, 26, 33–35 and 61.

**Blocked by:** 26, 27

**Status:** done

- [x] The upper-right panel shows the top five findings, each with its severity, rule and target count, and a link to the full section.
- [x] The Findings section lists every finding with all its targets and how it is fixed. No finding asks a partner to write a note.
- [x] Stack findings are shown apart from lint findings, with different wording.
- [x] A click on a target focuses it, and `section=findings` survives a reload.
- [x] On the day-one fixture the first finding lists every need as uncovered.
- [x] Playwright: the panel and the section on the fixture vault and the day-one fixture; a target focuses from the keyboard. Alfa passes.

## Comments

**2026-12-03, built by an agent.** On branch `jarvis-29-33` of the Agentic OS repo (worktree `/home/jozsef/Code/agentic-os-int`), not merged into `main` and not pushed. Tickets 29 to 33 were built in parallel on branches `ticket-29` to `ticket-33`, all cut from `ticket-28`, then merged into `jarvis-29-33`. That branch has three commits of its own: `18ab312`, the last merge, which covers every section in the centre; `1329940`, a CSS block fix after the merge; and `35a6394`, the review fixes. `jarvis-29-33` contains `ticket-28`, so merging it brings 24 to 28 with it.

After the review: `npm run typecheck` passes, `npm test` passes (1540 passed, 4 skipped), and Playwright passes 88 of 88 on the whole suite. The vault lint is unchanged: 0 errors, 1 finding, 162 to do.

Built in `5de5cdc`. Main files: `FindingsPanel.tsx`, `FindingsSection.tsx` and `findings-view.ts`, which holds the ordering, the wording, the severity tones and the "not lint" sentence. Tests: `tests/jarvis-findings-view.test.ts`, `tests/browser/findings.spec.ts` and `findings-day-one.spec.ts`.

For the owner to confirm:
- The rule sentences and target words were written by the agent.
- High, medium and low use the err, warn and neutral tones; these are placeholders for the design loop.
- "Top five" is every finding while there are five rules.
