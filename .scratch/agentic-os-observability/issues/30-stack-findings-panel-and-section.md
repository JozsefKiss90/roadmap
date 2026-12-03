# 30: The stack findings panel and section

**What to build:** The worst stack findings are always in view in the upper right, and the Findings section lists all five rules with their targets. A click on a target focuses it. See the [Jarvis spec](../spec-jarvis.md), section "Stack findings", stories 25, 26, 33–35 and 61.

**Blocked by:** 26, 27

**Status:** ready-for-agent

- [ ] The upper-right panel shows the top five findings, each with its severity, rule and target count, and a link to the full section.
- [ ] The Findings section lists every finding with all its targets and how it is fixed. No finding asks a partner to write a note.
- [ ] Stack findings are shown apart from lint findings, with different wording.
- [ ] A click on a target focuses it, and `section=findings` survives a reload.
- [ ] On the day-one fixture the first finding lists every need as uncovered.
- [ ] Playwright: the panel and the section on the fixture vault and the day-one fixture; a target focuses from the keyboard. Alfa passes.
